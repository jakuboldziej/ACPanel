import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../../config.js";
import { HttpError, SAFE_NAME, exists } from "../../core/fsutil.js";
import { BACKUP_MANIFEST } from "../../core/serverCfg.js";
import { dirSize } from "../mods/archive.js";

export const CONTENT_KINDS = ["cars", "cars_off", "tracks"] as const;
export type ContentKind = (typeof CONTENT_KINDS)[number];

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

const sizeCache = new Map<string, number>();

export function contentParent(kind: ContentKind): string {
  return kind === "cars" ? config.carsDir : kind === "cars_off" ? config.carsOffDir : config.tracksDir;
}

export function fileTarget(name: string): string {
  return path.join(config.cfgDir, name);
}

export function backupDir(id: string): string {
  return path.join(config.backupsDir, id);
}

export async function resolveBackup(id: string): Promise<string> {
  if (!SAFE_NAME.test(id) || id.includes("..")) throw new HttpError(400, "Invalid backup id");
  const dir = backupDir(id);
  const stat = await fs.stat(dir).catch(() => null);
  if (!stat?.isDirectory()) throw new HttpError(404, "Backup not found");
  return dir;
}

function parseStamp(id: string): string | null {
  const m = id.match(/^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z$/);
  return m ? `${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z` : null;
}

async function readReason(dir: string): Promise<string | null> {
  try {
    const data = JSON.parse(await fs.readFile(path.join(dir, BACKUP_MANIFEST), "utf8")) as { reason?: unknown };
    return typeof data.reason === "string" ? data.reason : null;
  } catch {
    return null;
  }
}

async function sameContent(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([fs.readFile(a), fs.readFile(b)]);
  return x.equals(y);
}

async function listFiles(dir: string): Promise<BackupFile[]> {
  const out: BackupFile[] = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    if (!e.isFile() || e.name === BACKUP_MANIFEST || !SAFE_NAME.test(e.name)) continue;
    const full = path.join(dir, e.name);
    const target = fileTarget(e.name);
    const status = !(await exists(target)) ? "missing" : (await sameContent(full, target)) ? "same" : "changed";
    out.push({ name: e.name, bytes: (await fs.stat(full)).size, status });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

async function cachedSize(dir: string): Promise<number> {
  const hit = sizeCache.get(dir);
  if (hit !== undefined) return hit;
  const size = await dirSize(dir);
  sizeCache.set(dir, size);
  return size;
}

export function forgetSize(dir: string): void {
  for (const key of sizeCache.keys()) if (key === dir || key.startsWith(dir + path.sep)) sizeCache.delete(key);
}

async function listContent(dir: string): Promise<BackupContent[]> {
  const out: BackupContent[] = [];
  for (const kind of CONTENT_KINDS) {
    const parent = path.join(dir, "content", kind);
    if (!(await exists(parent))) continue;
    for (const e of await fs.readdir(parent, { withFileTypes: true })) {
      if (!e.isDirectory() || !SAFE_NAME.test(e.name)) continue;
      const currentExists =
        kind === "tracks"
          ? await exists(path.join(config.tracksDir, e.name))
          : (await exists(path.join(config.carsDir, e.name))) || (await exists(path.join(config.carsOffDir, e.name)));
      out.push({ kind, id: e.name, bytes: await cachedSize(path.join(parent, e.name)), currentExists });
    }
  }
  return out;
}

export async function readBackup(id: string): Promise<BackupInfo> {
  const dir = await resolveBackup(id);
  const [files, content, reason, stat] = await Promise.all([listFiles(dir), listContent(dir), readReason(dir), fs.stat(dir)]);
  return {
    id,
    createdAt: parseStamp(id) ?? stat.mtime.toISOString(),
    reason,
    files,
    content,
    bytes: files.reduce((s, f) => s + f.bytes, 0) + content.reduce((s, c) => s + c.bytes, 0),
  };
}

export async function listBackups(): Promise<BackupInfo[]> {
  if (!(await exists(config.backupsDir))) return [];
  const entries = await fs.readdir(config.backupsDir, { withFileTypes: true });
  const ids = entries.filter((e) => e.isDirectory() && SAFE_NAME.test(e.name)).map((e) => e.name);
  const list = await Promise.all(ids.map((id) => readBackup(id)));
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
}

export async function readBackupFile(id: string, name: string): Promise<{ name: string; backup: string; current: string | null }> {
  const dir = await resolveBackup(id);
  if (!SAFE_NAME.test(name) || name === BACKUP_MANIFEST) throw new HttpError(400, "Invalid file name");
  const full = path.join(dir, name);
  const stat = await fs.stat(full).catch(() => null);
  if (!stat?.isFile()) throw new HttpError(404, "File not found in backup");
  if (stat.size > 2 * 1024 * 1024) throw new HttpError(413, "File too large to preview");
  const current = await fs.readFile(fileTarget(name), "utf8").catch(() => null);
  return { name, backup: await fs.readFile(full, "utf8"), current };
}
