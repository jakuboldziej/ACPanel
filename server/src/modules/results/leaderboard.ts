import path from "node:path";
import { config } from "../../config.js";
import { carDisplayName } from "../../core/carNames.js";
import { readUiJson, trackMeta } from "../../core/uiMeta.js";
import { allLaps, driverKey, hiddenDrivers, type Lap } from "./store.js";

export const PERIODS = ["all", "month", "week"] as const;
export type Period = (typeof PERIODS)[number];

export interface LeaderboardQuery {
  track: string;
  layout: string;
  car?: string;
  period: Period;
  includeHidden: boolean;
}

export interface LeaderboardRow {
  pos: number;
  driver: string;
  name: string;
  car: string;
  carName: string;
  lapMs: number;
  gapMs: number | null;
  validLaps: number;
  at: string;
  hidden: boolean;
}

export interface Combo {
  track: string;
  layout: string;
  laps: number;
  lastAt: string;
  cars: string[];
}

export function periodStart(period: Period, now = new Date()): Date | null {
  if (period === "all") return null;
  const d = new Date(now.getFullYear(), now.getMonth(), period === "month" ? 1 : now.getDate());
  if (period === "week") d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export function buildLeaderboard(laps: Lap[], q: LeaderboardQuery, hidden: Set<string>, now = new Date()): Omit<LeaderboardRow, "carName">[] {
  const since = periodStart(q.period, now)?.toISOString() ?? "";
  const best = new Map<string, { lap: Lap; valid: number; name: string }>();
  for (const lap of laps) {
    if (lap.cuts > 0 || lap.track !== q.track || lap.layout !== q.layout || lap.t < since) continue;
    if (q.car && lap.car !== q.car) continue;
    const key = driverKey(lap);
    if (!q.includeHidden && hidden.has(key)) continue;
    const cur = best.get(key);
    if (!cur) best.set(key, { lap, valid: 1, name: lap.name });
    else {
      cur.valid++;
      cur.name = lap.name;
      if (lap.lapMs < cur.lap.lapMs) cur.lap = lap;
    }
  }
  const rows = [...best.entries()].sort(([, a], [, b]) => a.lap.lapMs - b.lap.lapMs || a.lap.t.localeCompare(b.lap.t));
  const leader = rows[0]?.[1].lap.lapMs ?? 0;
  return rows.map(([key, v], i) => ({
    pos: i + 1,
    driver: key,
    name: v.name,
    car: v.lap.car,
    lapMs: v.lap.lapMs,
    gapMs: i === 0 ? null : v.lap.lapMs - leader,
    validLaps: v.valid,
    at: v.lap.t,
    hidden: hidden.has(key),
  }));
}

export async function leaderboard(q: LeaderboardQuery): Promise<LeaderboardRow[]> {
  const rows = buildLeaderboard(await allLaps(), q, await hiddenDrivers());
  const out: LeaderboardRow[] = [];
  for (const r of rows) out.push({ ...r, carName: await carDisplayName(r.car) });
  return out;
}

export async function combos(): Promise<Combo[]> {
  const map = new Map<string, Combo & { carSet: Set<string> }>();
  for (const lap of await allLaps()) {
    const key = `${lap.track}\u0000${lap.layout}`;
    const c = map.get(key) ?? { track: lap.track, layout: lap.layout, laps: 0, lastAt: lap.t, cars: [], carSet: new Set<string>() };
    c.laps++;
    if (lap.t > c.lastAt) c.lastAt = lap.t;
    c.carSet.add(lap.car);
    map.set(key, c);
  }
  return [...map.values()]
    .map(({ carSet, ...c }) => ({ ...c, cars: [...carSet].sort() }))
    .sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

export async function carNames(ids: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const id of ids) out[id] = await carDisplayName(id);
  return out;
}

export async function trackNames(list: { track: string; layout: string }[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const { track, layout } of list) {
    if (!/^[\w.-]+$/.test(track) || (layout && !/^[\w.-]+$/.test(layout))) continue;
    const ui = await readUiJson(path.join(config.tracksDir, track, "ui", ...(layout ? [layout] : []), "ui_track.json"));
    const name = trackMeta(ui).name;
    if (name) out[`${track}\u0000${layout}`] = name;
  }
  return out;
}
