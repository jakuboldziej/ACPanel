import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../../config.js";
import { HttpError, readLoose } from "../../core/fsutil.js";
import { findCarImage } from "../../core/preview.js";
import { getServerKey, readServerCfg } from "../../core/serverCfg.js";
import { carMeta, readUiJson, type CarSpecs } from "../../core/uiMeta.js";
import { sharingState } from "../sharing/service.js";

export interface PublicCar {
  id: string;
  name: string;
  brand: string | null;
  carClass: string | null;
  specs: CarSpecs | null;
  slots: number;
  skins: number;
  hasImage: boolean;
  downloadUrl: string | null;
}

const CACHE_MS = 60_000;
let cache: { at: number; value: Promise<PublicCar[]> } | null = null;

async function serverCars(): Promise<string[]> {
  const ini = await readServerCfg().catch(() => "");
  return (getServerKey(ini, "CARS") ?? "").split(";").map((c) => c.trim()).filter(Boolean);
}

async function slotCounts(): Promise<Map<string, number>> {
  const text = (await readLoose(config.entryList)) ?? "";
  const counts = new Map<string, number>();
  for (const m of text.matchAll(/^\s*MODEL\s*=\s*(\S+)/gim)) counts.set(m[1]!, (counts.get(m[1]!) ?? 0) + 1);
  return counts;
}

async function shareUrls(): Promise<Map<string, string>> {
  const state = await sharingState().catch(() => null);
  const urls = new Map<string, string>();
  for (const i of state?.items ?? []) {
    if (i.kind === "cars" && i.status === "ready" && i.version) {
      urls.set(i.id, `/api/public/content/cars/${encodeURIComponent(i.id)}.zip?v=${i.version}`);
    }
  }
  return urls;
}

async function build(): Promise<PublicCar[]> {
  const [ids, slots, urls] = await Promise.all([serverCars(), slotCounts(), shareUrls()]);
  const cars: PublicCar[] = [];
  for (const id of ids) {
    const dir = path.join(config.carsDir, id);
    if (!(await fs.stat(dir).then((s) => s.isDirectory(), () => false))) continue;
    const [ui, image, skinDirs] = await Promise.all([
      readUiJson(path.join(dir, "ui", "ui_car.json")),
      findCarImage(dir),
      fs.readdir(path.join(dir, "skins"), { withFileTypes: true }).catch(() => []),
    ]);
    const meta = carMeta(ui);
    cars.push({
      id,
      name: meta.name ?? id,
      brand: meta.brand,
      carClass: meta.carClass,
      specs: ui ? meta.specs : null,
      slots: slots.get(id) ?? 0,
      skins: skinDirs.filter((d) => d.isDirectory()).length,
      hasImage: image !== null,
      downloadUrl: urls.get(id) ?? null,
    });
  }
  return cars.sort((a, b) => a.name.localeCompare(b.name));
}

export function getPublicCars(): Promise<PublicCar[]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  const value = build();
  cache = { at: Date.now(), value };
  value.catch(() => (cache = null));
  return value;
}

export async function publicCarImage(id: string): Promise<string> {
  if (!(await serverCars()).includes(id)) throw new HttpError(404, "No image");
  const image = await findCarImage(path.join(config.carsDir, id));
  if (!image) throw new HttpError(404, "No image");
  return image.file;
}
