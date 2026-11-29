export { comboLabel, formatGap, formatLap } from "@/lib/laps";
import type { SessionType } from "./api";

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export const SESSION_LABEL: Record<SessionType, string> = {
  booking: "Booking",
  practice: "Practice",
  qualify: "Qualifying",
  race: "Race",
};
