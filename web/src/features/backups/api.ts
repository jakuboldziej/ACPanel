import { call } from "@/lib/http";

export type ContentKind = "cars" | "cars_off" | "tracks";

export interface BackupFile {
  name: string;
  bytes: number;
  status: "same" | "changed" | "missing";
}

export interface BackupContent {
  kind: ContentKind;
  id: string;
  bytes: number;
  currentExists: boolean;
}

export interface BackupInfo {
  id: string;
  createdAt: string;
  reason: string | null;
  files: BackupFile[];
  content: BackupContent[];
  bytes: number;
}

export interface FilePreview {
  name: string;
  backup: string;
  current: string | null;
}

export interface RestoreResult {
  restored: string[];
  safetyBackup: string | null;
  restartNeeded: boolean;
}

export interface PruneQuery {
  keepLatest: number;
  olderThanDays: number;
}

const base = "/admin/api/backups";
const id = (v: string) => encodeURIComponent(v);

export const backupsApi = {
  list: () => call<{ backups: BackupInfo[]; totalBytes: number }>(base),
  file: (backup: string, name: string) =>
    call<FilePreview>(`${base}/${id(backup)}/files/${id(name)}`),
  restore: (
    backup: string,
    selection: { files: string[]; content: string[] },
  ) =>
    call<RestoreResult>(`${base}/${id(backup)}/restore`, {
      method: "POST",
      body: JSON.stringify(selection),
    }),
  remove: (backup: string) =>
    call<{ freedBytes: number }>(`${base}/${id(backup)}`, { method: "DELETE" }),
  prune: (q: PruneQuery, dryRun: boolean) =>
    call<{ ids: string[]; freedBytes: number }>(`${base}/prune`, {
      method: "POST",
      body: JSON.stringify({ ...q, dryRun }),
    }),
};
