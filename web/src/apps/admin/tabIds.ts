export const TAB_IDS = ["players", "results", "cars", "grid", "tracks", "sessions", "rules", "presets", "plugins", "settings", "mods", "logs", "backups"] as const;

export type TabId = (typeof TAB_IDS)[number];

export function isTabId(value: string): value is TabId {
  return (TAB_IDS as readonly string[]).includes(value);
}
