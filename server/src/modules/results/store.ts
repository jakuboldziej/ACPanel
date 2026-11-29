import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../../config.js";
import { writeAtomic } from "../../core/fsutil.js";
import type { SessionType } from "./protocol.js";

export interface Lap {
  t: string;
  track: string;
  layout: string;
  car: string;
  guid: string;
  name: string;
  lapMs: number;
  cuts: number;
  session: SessionType;
  src: "live" | "file";
}

let cache: Lap[] | null = null;
let loading: Promise<Lap[]> | null = null;

function monthFile(iso: string): string {
  return path.join(config.lapsDir, `${iso.slice(0, 7)}.jsonl`);
}

async function load(): Promise<Lap[]> {
  const files = (await fs.readdir(config.lapsDir).catch(() => [] as string[])).filter((f) => f.endsWith(".jsonl")).sort();
  const laps: Lap[] = [];
  for (const f of files) {
    const text = await fs.readFile(path.join(config.lapsDir, f), "utf8");
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      try {
        laps.push(JSON.parse(line) as Lap);
      } catch {
        continue;
      }
    }
  }
  return laps.sort((a, b) => a.t.localeCompare(b.t));
}

export async function allLaps(): Promise<Lap[]> {
  if (cache) return cache;
  loading ??= load().then((l) => (cache = l));
  return loading;
}

export async function appendLaps(laps: Lap[]): Promise<void> {
  if (!laps.length) return;
  const all = await allLaps();
  await fs.mkdir(config.lapsDir, { recursive: true });
  const byFile = new Map<string, string>();
  for (const lap of laps) {
    const f = monthFile(lap.t);
    byFile.set(f, (byFile.get(f) ?? "") + JSON.stringify(lap) + "\n");
  }
  for (const [f, text] of byFile) await fs.appendFile(f, text);
  all.push(...laps);
  all.sort((a, b) => a.t.localeCompare(b.t));
}

export function driverKey(lap: Pick<Lap, "guid" | "name">): string {
  return lap.guid && lap.guid !== "0" ? lap.guid : `name:${lap.name}`;
}

export async function hiddenDrivers(): Promise<Set<string>> {
  try {
    return new Set(JSON.parse(await fs.readFile(config.hiddenDrivers, "utf8")) as string[]);
  } catch {
    return new Set();
  }
}

export async function setDriverHidden(key: string, hidden: boolean): Promise<void> {
  const set = await hiddenDrivers();
  if (hidden) set.add(key);
  else set.delete(key);
  await fs.mkdir(path.dirname(config.hiddenDrivers), { recursive: true });
  await writeAtomic(config.hiddenDrivers, JSON.stringify([...set].sort(), null, 2) + "\n");
}
