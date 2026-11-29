import type { Period } from "@/lib/laps";

export type SessionType = "booking" | "practice" | "qualify" | "race";

export interface PublicStatus {
  online: boolean;
  name: string | null;
  description: string | null;
  location: string | null;
  track: {
    id: string;
    layout: string;
    name: string;
    lengthMeters: number | null;
    city: string | null;
    country: string | null;
    hasPreview: boolean;
    hasOutline: boolean;
  } | null;
  conditions: { timeOfDay: string | null; windKmh: number | null; grip: number | null } | null;
  assists: { label: string; value: string }[];
  session: { type: SessionType; timeLeftSeconds: number | null; raceLaps: number | null } | null;
  players: { count: number; max: number; list: { name: string; car: string; carName: string }[] };
  weather: { ambient: number; road: number } | null;
  joinUrl: string | null;
  passwordProtected: boolean;
}

export interface PublicCar {
  id: string;
  name: string;
  brand: string | null;
  carClass: string | null;
  specs: { bhp: string | null; weight: string | null; topspeed: string | null; pwratio: string | null } | null;
  slots: number;
  skins: number;
  hasImage: boolean;
  downloadUrl: string | null;
}

export interface Combo {
  track: string;
  layout: string;
  laps: number;
  lastAt: string;
  cars: string[];
}

export interface PublicLapRow {
  pos: number;
  name: string;
  car: string;
  carName: string;
  lapMs: number;
  gapMs: number | null;
  validLaps: number;
  at: string;
}

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

export const publicApi = {
  status: () => get<PublicStatus>("/api/public/status"),
  cars: () => get<PublicCar[]>("/api/public/cars"),
  combos: () => get<{ combos: Combo[]; carNames: Record<string, string>; trackNames: Record<string, string> }>("/api/public/leaderboard/combos"),
  leaderboard: (q: { track: string; layout: string; car: string; period: Period }) => {
    const p = new URLSearchParams({ track: q.track, layout: q.layout, period: q.period });
    if (q.car) p.set("car", q.car);
    return get<PublicLapRow[]>(`/api/public/leaderboard?${p}`);
  },
};

export const carImageUrl = (id: string) => `/api/public/cars/${encodeURIComponent(id)}/image`;
export const trackImageUrl = (kind: "preview" | "outline") => `/api/public/track/image?kind=${kind}`;
