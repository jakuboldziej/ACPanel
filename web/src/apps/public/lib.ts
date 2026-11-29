import type { SessionType } from "./api";

export const SESSION_LABEL: Record<SessionType, string> = {
  booking: "Booking",
  practice: "Practice",
  qualify: "Qualifying",
  race: "Race",
};

export function formatTimeLeft(seconds: number | null): string | null {
  if (seconds === null || seconds < 0) return null;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h} h ${m} min left` : `${m} min left`;
}

export function formatKm(meters: number | null): string | null {
  return meters ? `${(meters / 1000).toFixed(meters >= 10_000 ? 1 : 2)} km` : null;
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
