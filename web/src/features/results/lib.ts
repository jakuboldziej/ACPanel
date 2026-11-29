import type { SessionType } from "./api";

export function formatLap(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return "–";
  const m = Math.floor(ms / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const rest = String(ms % 1000).padStart(3, "0");
  return m > 0 ? `${m}:${String(s).padStart(2, "0")}.${rest}` : `${s}.${rest}`;
}

export function formatGap(ms: number | null): string {
  return ms === null ? "" : `+${formatLap(ms)}`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function comboLabel(track: string, layout: string): string {
  return layout ? `${track} / ${layout}` : track;
}

export const SESSION_LABEL: Record<SessionType, string> = {
  booking: "Booking",
  practice: "Practice",
  qualify: "Qualifying",
  race: "Race",
};
