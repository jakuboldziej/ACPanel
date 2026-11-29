import { call } from "@/lib/http";

export type SessionType = "booking" | "practice" | "qualify" | "race";
export type { Period } from "@/lib/laps";
import type { Period } from "@/lib/laps";

export interface RecordingStatus {
  port: number;
  listening: boolean;
  error: string | null;
  lastPacketAt: string | null;
  session: { track: string; layout: string; name: string; sessionType: SessionType } | null;
  lapsRecorded: number;
  configured: boolean;
  expectedAddress: string;
  configuredAddress: string | null;
  conflict: string | null;
}

export interface Combo {
  track: string;
  layout: string;
  laps: number;
  lastAt: string;
  cars: string[];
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

export interface SessionDetails {
  file: string;
  endedAt: string;
  type: SessionType;
  track: string;
  layout: string;
  classification: {
    pos: number;
    name: string;
    guid: string;
    car: string;
    carName: string;
    laps: number;
    bestLapMs: number | null;
    totalMs: number | null;
    gapMs: number | null;
  }[];
  laps: { name: string; car: string; lapMs: number; sectorsMs: number[]; cuts: number; tyre: string | null }[];
}

export interface LeaderboardFilter {
  track: string;
  layout: string;
  car: string;
  period: Period;
}

const BASE = "/admin/api/results";

export const resultsApi = {
  recording: () => call<RecordingStatus>(`${BASE}/recording`),
  enableRecording: (force = false) =>
    call<{ backup: string }>(`${BASE}/recording/enable`, { method: "POST", body: JSON.stringify({ force }) }),
  combos: () => call<{ combos: Combo[]; carNames: Record<string, string>; trackNames: Record<string, string> }>(`${BASE}/combos`),
  leaderboard: (f: LeaderboardFilter) => {
    const q = new URLSearchParams({ track: f.track, layout: f.layout, period: f.period });
    if (f.car) q.set("car", f.car);
    return call<LeaderboardRow[]>(`${BASE}/leaderboard?${q}`);
  },
  setHidden: (driver: string, hidden: boolean) =>
    call<{ ok: true }>(`${BASE}/drivers/${encodeURIComponent(driver)}/hidden`, {
      method: "PUT",
      body: JSON.stringify({ hidden }),
    }),
  sessions: () => call<SessionSummary[]>(`${BASE}/sessions`),
  session: (file: string) => call<SessionDetails>(`${BASE}/sessions/${encodeURIComponent(file)}`),
};
