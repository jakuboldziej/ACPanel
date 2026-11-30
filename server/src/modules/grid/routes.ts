import { Router } from "express";
import { withLock } from "../../core/lock.js";
import { getGridState, saveGrid } from "./service.js";
import { gridSettingsSchema } from "./settings.js";

export const gridRouter = Router();

gridRouter.get("/", async (_req, res) => {
  res.json(await getGridState());
});

gridRouter.put("/", async (req, res) => {
  const settings = gridSettingsSchema.parse(req.body);
  res.json(await withLock(() => saveGrid(settings)));
});
