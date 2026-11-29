import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { carDisplayName } from "../../core/carNames.js";
import { HttpError } from "../../core/fsutil.js";
import { serverRoot } from "../server/service.js";
import { SESSION_TYPES, trackId, type SessionType } from "./protocol.js";

const FILE = /^(\d{4})_(\d{2})_(\d{2})_(\d{2})_(\d{2})_([A-Z]+)\.json$/;

const resultSchema = z.object({
  TrackName: z.string().default(""),
  TrackConfig: z.string().default(""),
  Type: z.string().default(""),
  Result: z
    .array(
      z.object({
        DriverName: z.string().default(""),
        DriverGuid: z.string().default(""),
        CarId: z.number(),
        CarModel: z.string().default(""),
        BestLap: z.number().default(0),
        TotalTime: z.number().default(0),
      }),
    )
    .nullish(),
  Laps: z
    .array(
      z.object({
        DriverName: z.string().default(""),
        DriverGuid: z.string().default(""),
        CarId: z.number(),
        CarModel: z.string().default(""),
        Timestamp: z.number().default(0),
        LapTime: z.number(),
        Sectors: z.array(z.number()).nullish(),
        Cuts: z.number().default(0),
        Tyre: z.string().nullish(),
      }),
    )
    .nullish(),
});

export type ResultFile = z.infer<typeof resultSchema>;

export interface SessionSummary {
  file: string;
  endedAt: string;
  type: SessionType;
  track: string;
  layout: string;
  drivers: number;
  laps: number;
  winner: string | null;
}

export interface ClassificationRow {
  pos: number;
  name: string;
  guid: string;
  car: string;
  carName: string;
  laps: number;
  bestLapMs: number | null;
  totalMs: number | null;
  gapMs: number | null;
}

export interface SessionLap {
  name: string;
  car: string;
  lapMs: number;
  sectorsMs: number[];
  cuts: number;
  tyre: string | null;
}

export async function resultsDir(): Promise<string> {
  return path.join(await serverRoot(), "results");
}

export function fileTime(file: string, mtime: Date): Date {
  const m = FILE.exec(file);
  if (!m) return mtime;
  const [, y, mo, d, h, mi] = m.map(Number) as number[];
  return new Date(y!, mo! - 1, d!, h!, mi!);
}

export function sessionTypeOf(type: string): SessionType {
  const t = type.toLowerCase();
  if (t.startsWith("qual")) return "qualify";
  return (SESSION_TYPES as readonly string[]).includes(t) ? (t as SessionType) : "practice";
}

export async function listResultFiles(): Promise<{ file: string; full: string; at: Date }[]> {
  const dir = await resultsDir();
  const names = (await fs.readdir(dir).catch(() => [] as string[])).filter((f) => f.endsWith(".json"));
  const out = [];
  for (const file of names) {
    const full = path.join(dir, file);
    const st = await fs.stat(full).catch(() => null);
    if (st?.isFile()) out.push({ file, full, at: fileTime(file, st.mtime) });
  }
  return out.sort((a, b) => b.at.getTime() - a.at.getTime());
}

export async function readResultFile(full: string): Promise<ResultFile> {
  return resultSchema.parse(JSON.parse(await fs.readFile(full, "utf8")));
}

const hasDriver = (r: { DriverName: string }) => r.DriverName.trim() !== "";

function classify(data: ResultFile, type: SessionType): Omit<ClassificationRow, "carName">[] {
  const laps = data.Laps ?? [];
  const lapCount = new Map<number, number>();
  for (const l of laps) lapCount.set(l.CarId, (lapCount.get(l.CarId) ?? 0) + 1);
  const rows = (data.Result ?? [])
    .filter(hasDriver)
    .map((r) => ({
      name: r.DriverName,
      guid: r.DriverGuid,
      car: r.CarModel,
      laps: lapCount.get(r.CarId) ?? 0,
      bestLapMs: r.BestLap > 0 && r.BestLap < 999_999_999 ? r.BestLap : null,
      totalMs: r.TotalTime > 0 ? r.TotalTime : null,
    }));
  if (type !== "race") {
    rows.sort((a, b) => (a.bestLapMs ?? Infinity) - (b.bestLapMs ?? Infinity));
  }
  const lead = rows[0];
  return rows.map((r, i) => ({
    pos: i + 1,
    ...r,
    gapMs:
      i === 0 || !lead
        ? null
        : type === "race"
          ? r.laps === lead.laps && r.totalMs && lead.totalMs
            ? r.totalMs - lead.totalMs
            : null
          : r.bestLapMs && lead.bestLapMs
            ? r.bestLapMs - lead.bestLapMs
            : null,
  }));
}

export async function listSessions(limit: number): Promise<SessionSummary[]> {
  const out: SessionSummary[] = [];
  for (const f of (await listResultFiles()).slice(0, limit)) {
    try {
      const data = await readResultFile(f.full);
      const type = sessionTypeOf(data.Type);
      const rows = classify(data, type).filter((r) => r.laps > 0);
      out.push({
        file: f.file,
        endedAt: f.at.toISOString(),
        type,
        track: trackId(data.TrackName),
        layout: data.TrackConfig,
        drivers: rows.length,
        laps: (data.Laps ?? []).length,
        winner: rows[0]?.name ?? null,
      });
    } catch {
      continue;
    }
  }
  return out;
}

export async function sessionDetails(file: string) {
  if (!/^[\w.-]+\.json$/.test(file)) throw new HttpError(400, "Invalid file name");
  const f = (await listResultFiles()).find((x) => x.file === file);
  if (!f) throw new HttpError(404, "No such session");
  const data = await readResultFile(f.full);
  const type = sessionTypeOf(data.Type);
  const rows = classify(data, type).filter((r) => r.laps > 0 || r.totalMs);
  const classification: ClassificationRow[] = [];
  for (const r of rows) classification.push({ ...r, carName: await carDisplayName(r.car) });
  const laps: SessionLap[] = (data.Laps ?? []).map((l) => ({
    name: l.DriverName,
    car: l.CarModel,
    lapMs: l.LapTime,
    sectorsMs: l.Sectors ?? [],
    cuts: l.Cuts,
    tyre: l.Tyre ?? null,
  }));
  return {
    file,
    endedAt: f.at.toISOString(),
    type,
    track: trackId(data.TrackName),
    layout: data.TrackConfig,
    classification,
    laps,
  };
}
