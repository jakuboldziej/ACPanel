import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../../config.js";
import { HttpError, exists, moveDir, writeAtomic } from "../../core/fsutil.js";
import { BACKUP_MANIFEST, backupStamp, writeBackupManifest } from "../../core/serverCfg.js";
import { contentParent, fileTarget, forgetSize, readBackup, resolveBackup, type ContentKind } from "./store.js";

export interface RestoreSelection {
  files?: string[];
  content?: string[];
}

export interface RestoreResult {
  restored: string[];
  safetyBackup: string | null;
  restartNeeded: boolean;
}

function currentLocations(kind: ContentKind, id: string): { kind: ContentKind; dir: string }[] {
  const kinds: ContentKind[] = kind === "tracks" ? ["tracks"] : ["cars", "cars_off"];
  return kinds.map((k) => ({ kind: k, dir: path.join(contentParent(k), id) }));
}

async function removeIfEmpty(dir: string): Promise<void> {
  const entries = await fs.readdir(dir).catch(() => null);
  if (entries && entries.length === 0) await fs.rmdir(dir).catch(() => {});
}

export async function restoreBackup(id: string, selection: RestoreSelection): Promise<RestoreResult> {
  const dir = await resolveBackup(id);
  const info = await readBackup(id);
  const files = selection.files ?? info.files.map((f) => f.name);
  const contentKeys = selection.content ?? info.content.map((c) => `${c.kind}/${c.id}`);
  for (const name of files) if (!info.files.some((f) => f.name === name)) throw new HttpError(400, `${name} is not in this backup`);
  const content = contentKeys.map((key) => {
    const item = info.content.find((c) => `${c.kind}/${c.id}` === key);
    if (!item) throw new HttpError(400, `${key} is not in this backup`);
    return item;
  });
  if (files.length === 0 && content.length === 0) throw new HttpError(400, "Nothing selected to restore");

  const stamp = backupStamp();
  const safetyDir = path.join(config.backupsDir, stamp === id ? `${stamp}-safety` : stamp);
  let safetyUsed = false;
  const ensureSafety = async () => {
    if (safetyUsed) return;
    await fs.mkdir(safetyDir, { recursive: true });
    await writeBackupManifest(safetyDir, info.reason ? `Before restoring "${info.reason}"` : "Before restore");
    safetyUsed = true;
  };

  for (const name of files) {
    const target = fileTarget(name);
    if (await exists(target)) {
      await ensureSafety();
      await fs.copyFile(target, path.join(safetyDir, name));
    }
  }
  for (const item of content) {
    for (const loc of currentLocations(item.kind, item.id)) {
      if (!(await exists(loc.dir))) continue;
      await ensureSafety();
      const parent = path.join(safetyDir, "content", loc.kind);
      await fs.mkdir(parent, { recursive: true });
      await moveDir(loc.dir, path.join(parent, item.id));
    }
  }

  const restored: string[] = [];
  for (const name of files) {
    await fs.mkdir(config.cfgDir, { recursive: true });
    await writeAtomic(fileTarget(name), await fs.readFile(path.join(dir, name), "utf8"));
    restored.push(name);
  }
  for (const item of content) {
    const src = path.join(dir, "content", item.kind, item.id);
    await fs.mkdir(contentParent(item.kind), { recursive: true });
    await moveDir(src, path.join(contentParent(item.kind), item.id));
    forgetSize(src);
    await removeIfEmpty(path.join(dir, "content", item.kind));
    restored.push(`${item.kind}/${item.id}`);
  }
  await removeIfEmpty(path.join(dir, "content"));
  const left = await fs.readdir(dir);
  if (left.length === 0 || (left.length === 1 && left[0] === BACKUP_MANIFEST)) await fs.rm(dir, { recursive: true, force: true });

  return { restored, safetyBackup: safetyUsed ? path.basename(safetyDir) : null, restartNeeded: true };
}
