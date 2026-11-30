import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { config } from "../../config.js";
import { writeAtomic } from "../../core/fsutil.js";
import { IniDoc } from "../../core/ini.js";

const text = (max: number) =>
  z
    .string()
    .max(max)
    .transform((v) => v.replace(/[\r\n;\[\]]/g, " ").trim());

export const bopSchema = z.object({
  ballast: z.number().int().min(0).max(500),
  restrictor: z.number().int().min(0).max(100),
});

export const reservationSchema = z.object({
  guid: z.string().regex(/^7656\d{13}$/, "Steam ID must be 17 digits starting with 7656"),
  name: text(60),
  team: text(60),
  model: z.string().regex(/^[A-Za-z0-9_][A-Za-z0-9_.\-]*$/),
  skin: z.string().regex(/^[^\r\n;\/\\]*$/).max(100),
});

export const gridSettingsSchema = z.object({
  bop: z.record(z.string(), bopSchema),
  reservations: z.array(reservationSchema).max(200),
});

export type Bop = z.infer<typeof bopSchema>;
export type Reservation = z.infer<typeof reservationSchema>;
export type GridSettings = z.infer<typeof gridSettingsSchema>;

export const EMPTY_GRID: GridSettings = { bop: {}, reservations: [] };

export interface EntrySlot {
  model: string;
  skin: string;
  name: string;
  team: string;
  guid: string;
  ballast: number;
  restrictor: number;
}

export function parseEntryList(text: string): EntrySlot[] {
  const doc = IniDoc.parse(text);
  return doc
    .sections()
    .filter((s) => /^CAR_\d+$/i.test(s))
    .map((s) => {
      const get = (k: string) => (doc.get(s, k) ?? "").split(";")[0]!.trim();
      return {
        model: get("MODEL"),
        skin: get("SKIN"),
        name: get("DRIVERNAME"),
        team: get("TEAM"),
        guid: get("GUID"),
        ballast: Number.parseInt(get("BALLAST"), 10) || 0,
        restrictor: Number.parseInt(get("RESTRICTOR"), 10) || 0,
      };
    })
    .filter((s) => s.model);
}

export function settingsFromEntries(slots: EntrySlot[]): GridSettings {
  const bop: GridSettings["bop"] = {};
  const reservations: Reservation[] = [];
  for (const s of slots) {
    if (!bop[s.model] && (s.ballast || s.restrictor)) bop[s.model] = { ballast: s.ballast, restrictor: s.restrictor };
    if (/^7656\d{13}$/.test(s.guid)) reservations.push({ guid: s.guid, name: s.name, team: s.team, model: s.model, skin: s.skin });
  }
  return { bop, reservations };
}

export async function readEntrySlots(): Promise<EntrySlot[]> {
  return parseEntryList(await fs.readFile(config.entryList, "utf8").catch(() => ""));
}

export async function loadGridSettings(): Promise<GridSettings> {
  try {
    return gridSettingsSchema.parse(JSON.parse(await fs.readFile(config.gridSettings, "utf8")));
  } catch {
    return settingsFromEntries(await readEntrySlots());
  }
}

export async function saveGridSettings(settings: GridSettings): Promise<void> {
  await fs.mkdir(path.dirname(config.gridSettings), { recursive: true });
  await writeAtomic(config.gridSettings, `${JSON.stringify(settings, null, 2)}\n`);
}
