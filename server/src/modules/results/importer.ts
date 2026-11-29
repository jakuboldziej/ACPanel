import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../../config.js";
import { writeAtomic } from "../../core/fsutil.js";
import { trackId } from "./protocol.js";
import { listResultFiles, readResultFile, sessionTypeOf } from "./resultFiles.js";
import { allLaps, appendLaps, type Lap } from "./store.js";

const DEDUP_WINDOW_MS = 6 * 60 * 60 * 1000;
const stateFile = () => path.join(config.lapsDir, "imported.json");

async function importedFiles(): Promise<Set<string>> {
  try {
    return new Set(JSON.parse(await fs.readFile(stateFile(), "utf8")) as string[]);
  } catch {
    return new Set();
  }
}

function isDuplicate(existing: Lap[], lap: Lap): boolean {
  const t = Date.parse(lap.t);
  return existing.some(
    (e) =>
      e.lapMs === lap.lapMs &&
      e.car === lap.car &&
      e.track === lap.track &&
      e.guid === lap.guid &&
      Math.abs(Date.parse(e.t) - t) < DEDUP_WINDOW_MS,
  );
}

let running: Promise<number> | null = null;

export function importResultFiles(): Promise<number> {
  running ??= run().finally(() => (running = null));
  return running;
}

async function run(): Promise<number> {
  const done = await importedFiles();
  const files = (await listResultFiles()).filter((f) => !done.has(f.file)).reverse();
  if (!files.length) return 0;
  const existing = await allLaps();
  let added = 0;
  for (const f of files) {
    try {
      const data = await readResultFile(f.full);
      const rawLaps = data.Laps ?? [];
      const lastTs = Math.max(0, ...rawLaps.map((l) => l.Timestamp));
      const laps: Lap[] = [];
      for (const l of rawLaps) {
        if (!l.DriverName.trim() || l.LapTime <= 0) continue;
        const lap: Lap = {
          t: new Date(f.at.getTime() - Math.max(0, lastTs - l.Timestamp)).toISOString(),
          track: trackId(data.TrackName),
          layout: data.TrackConfig,
          car: l.CarModel,
          guid: l.DriverGuid,
          name: l.DriverName,
          lapMs: l.LapTime,
          cuts: l.Cuts,
          session: sessionTypeOf(data.Type),
          src: "file",
        };
        if (!isDuplicate(existing, lap)) laps.push(lap);
      }
      await appendLaps(laps);
      added += laps.length;
    } catch (e) {
      console.error(`Importing ${f.file} failed:`, (e as Error).message);
    }
    done.add(f.file);
  }
  await fs.mkdir(config.lapsDir, { recursive: true });
  await writeAtomic(stateFile(), JSON.stringify([...done].sort(), null, 2) + "\n");
  return added;
}
