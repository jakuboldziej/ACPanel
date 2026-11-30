import { Router } from "express";
import { z } from "zod";
import { withLock } from "../../core/lock.js";
import { deleteBackup, pruneBackups } from "./prune.js";
import { restoreBackup } from "./restore.js";
import { listBackups, readBackupFile } from "./store.js";

const restoreBody = z.object({
  files: z.array(z.string()).optional(),
  content: z.array(z.string()).optional(),
});

const pruneBody = z.object({
  keepLatest: z.number().int().min(0).max(10_000),
  olderThanDays: z.number().int().min(0).max(10_000),
  dryRun: z.boolean().default(false),
});

export const backupsRouter = Router();

backupsRouter.get("/", async (_req, res) => {
  const backups = await listBackups();
  res.json({ backups, totalBytes: backups.reduce((s, b) => s + b.bytes, 0) });
});

backupsRouter.get("/:id/files/:name", async (req, res) => {
  res.json(await readBackupFile(req.params.id, req.params.name));
});

backupsRouter.post("/:id/restore", async (req, res) => {
  const body = restoreBody.parse(req.body ?? {});
  res.json(await withLock(() => restoreBackup(req.params.id, body)));
});

backupsRouter.delete("/:id", async (req, res) => {
  res.json(await withLock(() => deleteBackup(req.params.id)));
});

backupsRouter.post("/prune", async (req, res) => {
  const body = pruneBody.parse(req.body ?? {});
  res.json(body.dryRun ? await pruneBackups(body) : await withLock(() => pruneBackups(body)));
});
