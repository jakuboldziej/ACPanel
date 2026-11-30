import { config } from "../../config.js";
import { writeAtomic } from "../../core/fsutil.js";
import { readServerCfg, setServerKeys, writeServerCfg } from "../../core/serverCfg.js";
import { EMPTY_GRID, loadGridSettings, type GridSettings } from "../grid/settings.js";

export function allocateSlots(cars: string[], pitboxes: number, maxSlots: number): Map<string, number> {
  if (cars.length === 0) throw new Error("No cars");
  if (cars.length > pitboxes) throw new Error(`Too many cars (${cars.length}) for ${pitboxes} pitboxes`);
  const base = Math.floor(pitboxes / cars.length);
  const extra = pitboxes % cars.length;
  const out = new Map<string, number>();
  cars.forEach((car, k) => out.set(car, Math.min(base + (k < extra ? 1 : 0), maxSlots)));
  return out;
}

export function renderEntryList(slots: Map<string, number>, eol = "\n", grid: GridSettings = EMPTY_GRID): { text: string; total: number } {
  const parts: string[] = [];
  let i = 0;
  for (const [model, n] of slots) {
    const bop = grid.bop[model] ?? { ballast: 0, restrictor: 0 };
    const reserved = grid.reservations.filter((r) => r.model === model).slice(0, n);
    for (let s = 0; s < n; s++) {
      const r = reserved[s];
      parts.push(
        [
          `[CAR_${i}]`,
          `MODEL=${model}`,
          `SKIN=${r?.skin ?? ""}`,
          "SPECTATOR_MODE=0",
          `DRIVERNAME=${r?.name ?? ""}`,
          `TEAM=${r?.team ?? ""}`,
          `GUID=${r?.guid ?? ""}`,
          `BALLAST=${bop.ballast}`,
          `RESTRICTOR=${bop.restrictor}`,
          "",
        ].join(eol),
      );
      i++;
    }
  }
  return { text: parts.join(eol), total: i };
}

export async function writeEntries(slots: Map<string, number>, extraKeys: Record<string, string> = {}): Promise<number> {
  const ini = await readServerCfg();
  const eol = ini.includes("\r\n") ? "\r\n" : "\n";
  const { text, total } = renderEntryList(slots, eol, await loadGridSettings());
  await writeAtomic(config.entryList, text);
  await writeServerCfg(
    setServerKeys(ini, { ...extraKeys, CARS: [...slots.keys()].join(";"), MAX_CLIENTS: String(total) }),
  );
  return total;
}
