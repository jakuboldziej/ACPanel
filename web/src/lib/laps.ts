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

export function comboLabel(track: string, layout: string): string {
  return layout ? `${track} / ${layout}` : track;
}

export type Period = "all" | "month" | "week";

export const PERIOD_LABEL: Record<Period, string> = { all: "All time", month: "This month", week: "This week" };
