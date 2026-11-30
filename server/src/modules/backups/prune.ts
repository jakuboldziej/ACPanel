import fs from "node:fs/promises";
import { forgetSize, listBackups, resolveBackup } from "./store.js";

export interface PruneQuery {
  keepLatest: number;
  olderThanDays: number;
  dryRun: boolean;
}

export async function deleteBackup(id: string): Promise<{ freedBytes: number }> {
  const dir = await resolveBackup(id);
  const bytes = (await listBackups()).find((b) => b.id === id)?.bytes ?? 0;
  await fs.rm(dir, { recursive: true, force: true });
  forgetSize(dir);
  return { freedBytes: bytes };
}

export async function pruneBackups(q: PruneQuery, now = Date.now()): Promise<{ ids: string[]; freedBytes: number }> {
  const cutoff = now - q.olderThanDays * 86_400_000;
  const victims = (await listBackups()).slice(q.keepLatest).filter((b) => Date.parse(b.createdAt) < cutoff);
  const freedBytes = victims.reduce((s, b) => s + b.bytes, 0);
  if (!q.dryRun) for (const b of victims) await deleteBackup(b.id);
  return { ids: victims.map((b) => b.id), freedBytes };
}
