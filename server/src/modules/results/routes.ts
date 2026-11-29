import { Router } from "express";
import { z } from "zod";
import { withLock } from "../../core/lock.js";
import { importResultFiles } from "./importer.js";
import { carNames, combos, leaderboard, PERIODS, trackNames } from "./leaderboard.js";
import { enableRecording, recordingStatus } from "./recording.js";
import { listSessions, sessionDetails } from "./resultFiles.js";
import { setDriverHidden } from "./store.js";

export const leaderboardQuery = z.object({
  track: z.string().min(1).max(200),
  layout: z.string().max(200).default(""),
  car: z.string().max(200).optional(),
  period: z.enum(PERIODS).default("all"),
});

export async function combosWithNames() {
  const list = await combos();
  return {
    combos: list,
    carNames: await carNames([...new Set(list.flatMap((c) => c.cars))]),
    trackNames: await trackNames(list),
  };
}

export const resultsRouter = Router();

resultsRouter.get("/recording", async (_req, res) => {
  res.json(await recordingStatus());
});

resultsRouter.post("/recording/enable", async (req, res) => {
  const { force } = z.object({ force: z.boolean().default(false) }).parse(req.body ?? {});
  res.json(await withLock(() => enableRecording(force)));
});

resultsRouter.get("/combos", async (_req, res) => {
  res.json(await combosWithNames());
});

resultsRouter.get("/leaderboard", async (req, res) => {
  res.json(await leaderboard({ ...leaderboardQuery.parse(req.query), includeHidden: true }));
});

resultsRouter.put("/drivers/:key/hidden", async (req, res) => {
  const key = z.string().min(1).max(200).parse(req.params.key);
  const { hidden } = z.object({ hidden: z.boolean() }).parse(req.body);
  await setDriverHidden(key, hidden);
  res.json({ ok: true });
});

resultsRouter.get("/sessions", async (req, res) => {
  const { limit } = z.object({ limit: z.coerce.number().int().min(1).max(500).default(100) }).parse(req.query);
  res.json(await listSessions(limit));
});

resultsRouter.get("/sessions/:file", async (req, res) => {
  res.json(await sessionDetails(req.params.file));
});

resultsRouter.post("/import", async (_req, res) => {
  res.json({ added: await importResultFiles() });
});
