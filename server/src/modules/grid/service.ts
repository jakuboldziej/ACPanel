import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../../config.js";
import { carDisplayName } from "../../core/carNames.js";
import { HttpError, SAFE_NAME } from "../../core/fsutil.js";
import { backupCfg } from "../../core/serverCfg.js";
import { readUiJson } from "../../core/uiMeta.js";
import { writeEntries } from "../cars/entryList.js";
import { listPlayers } from "../players/service.js";
import { allLaps } from "../results/store.js";
import { loadGridSettings, readEntrySlots, saveGridSettings, type GridSettings } from "./settings.js";

export interface GridSkin {
  id: string;
  name: string;
}

export interface GridCar {
  id: string;
  name: string;
  slots: number;
  skins: GridSkin[];
}

export interface KnownDriver {
  guid: string;
  name: string;
  lastSeen: string | null;
  online: boolean;
}

export interface GridState {
  cars: GridCar[];
  settings: GridSettings;
  drivers: KnownDriver[];
  warnings: string[];
}

export async function currentSlots(): Promise<Map<string, number>> {
  const slots = new Map<string, number>();
  for (const s of await readEntrySlots()) slots.set(s.model, (slots.get(s.model) ?? 0) + 1);
  return slots;
}

async function carSkins(id: string): Promise<GridSkin[]> {
  const dir = path.join(config.carsDir, id, "skins");
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const skins = await Promise.all(
    entries
      .filter((e) => e.isDirectory() && SAFE_NAME.test(e.name))
      .map(async (e) => {
        const ui = await readUiJson(path.join(dir, e.name, "ui_skin.json"));
        const name = typeof ui?.skinname === "string" && ui.skinname.trim() ? ui.skinname.trim() : e.name;
        return { id: e.name, name };
      }),
  );
  return skins.sort((a, b) => a.id.localeCompare(b.id));
}

async function knownDrivers(): Promise<KnownDriver[]> {
  const byGuid = new Map<string, KnownDriver>();
  for (const lap of await allLaps()) {
    if (!/^7656\d{13}$/.test(lap.guid)) continue;
    const prev = byGuid.get(lap.guid);
    if (!prev || (prev.lastSeen ?? "") < lap.t) byGuid.set(lap.guid, { guid: lap.guid, name: lap.name, lastSeen: lap.t, online: false });
  }
  const { players } = await listPlayers().catch(() => ({ players: [] as { steamId: string | null; name: string }[] }));
  for (const p of players) {
    if (!p.steamId) continue;
    byGuid.set(p.steamId, { guid: p.steamId, name: p.name, lastSeen: new Date().toISOString(), online: true });
  }
  return [...byGuid.values()].sort((a, b) => Number(b.online) - Number(a.online) || (b.lastSeen ?? "").localeCompare(a.lastSeen ?? ""));
}

export function gridWarnings(slots: Map<string, number>, settings: GridSettings): string[] {
  const out: string[] = [];
  const perModel = new Map<string, number>();
  for (const r of settings.reservations) {
    perModel.set(r.model, (perModel.get(r.model) ?? 0) + 1);
    if (!slots.has(r.model)) out.push(`${r.name || r.guid} is reserved on ${r.model}, which is not on the server now, so the reservation is not active.`);
  }
  for (const [model, n] of perModel) {
    const have = slots.get(model);
    if (have !== undefined && n > have) out.push(`${model} has ${have} slots but ${n} reservations. Only the first ${have} are active.`);
  }
  return out;
}

export async function getGridState(): Promise<GridState> {
  const [slots, settings, drivers] = await Promise.all([currentSlots(), loadGridSettings(), knownDrivers()]);
  const cars = await Promise.all(
    [...slots].map(async ([id, n]) => ({ id, name: await carDisplayName(id), slots: n, skins: await carSkins(id) })),
  );
  return { cars, settings, drivers, warnings: gridWarnings(slots, settings) };
}

export function validateGrid(settings: GridSettings, slots: Map<string, number>): void {
  const seen = new Set<string>();
  for (const r of settings.reservations) {
    if (seen.has(r.guid)) throw new HttpError(400, `Steam ID ${r.guid} is reserved twice`);
    seen.add(r.guid);
  }
  const perModel = new Map<string, number>();
  for (const r of settings.reservations) {
    if (!slots.has(r.model)) continue;
    perModel.set(r.model, (perModel.get(r.model) ?? 0) + 1);
    if (perModel.get(r.model)! > slots.get(r.model)!) throw new HttpError(400, `More reservations than slots for ${r.model} (${slots.get(r.model)})`);
  }
}

export async function saveGrid(settings: GridSettings): Promise<{ backup: string; restartNeeded: boolean }> {
  const slots = await currentSlots();
  if (slots.size === 0) throw new HttpError(409, "entry_list.ini has no cars, enable cars first");
  validateGrid(settings, slots);
  const backup = await backupCfg("Grid");
  await saveGridSettings(settings);
  await writeEntries(slots);
  return { backup, restartNeeded: true };
}
