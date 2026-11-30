import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { makeFixture, withAcRoot } from "./helpers.js";

let acRoot = "";
const cfg = () => path.join(acRoot, "cfg", "server_cfg.ini");

describe("backups", () => {
  beforeAll(async () => {
    acRoot = makeFixture();
    await withAcRoot(acRoot);
  });

  it("lists, previews and restores config backups with a safety copy", async () => {
    const { backupFiles } = await import("../src/core/serverCfg.js");
    const { listBackups, readBackupFile } = await import("../src/modules/backups/store.js");
    const { restoreBackup } = await import("../src/modules/backups/restore.js");
    const original = fs.readFileSync(cfg(), "utf8");
    const dir = await backupFiles([cfg()], "Rules");
    fs.writeFileSync(cfg(), original.replace(/^NAME=.*$/m, "NAME=Changed"));

    const [first] = await listBackups();
    expect(first).toMatchObject({ id: path.basename(dir), reason: "Rules", files: [{ name: "server_cfg.ini", status: "changed" }] });
    const preview = await readBackupFile(first!.id, "server_cfg.ini");
    expect(preview.backup).toBe(original);
    expect(preview.current).toContain("NAME=Changed");

    const res = await restoreBackup(first!.id, {});
    expect(res.restored).toEqual(["server_cfg.ini"]);
    expect(fs.readFileSync(cfg(), "utf8")).toBe(original);
    const safety = fs.readFileSync(path.join(acRoot, "panel-backups", res.safetyBackup!, "server_cfg.ini"), "utf8");
    expect(safety).toContain("NAME=Changed");
    await expect(readBackupFile("..", "server_cfg.ini")).rejects.toMatchObject({ status: 400 });
    await expect(readBackupFile(first!.id, "../server_cfg.ini")).rejects.toMatchObject({ status: 400 });
  });

  it("swaps a replaced mod back and keeps the current one", async () => {
    const { restoreBackup } = await import("../src/modules/backups/restore.js");
    const { listBackups } = await import("../src/modules/backups/store.js");
    const id = "2026-01-01T00-00-00-000Z";
    const car = fs.readdirSync(path.join(acRoot, "content", "cars"))[0]!;
    const old = path.join(acRoot, "panel-backups", id, "content", "cars", car);
    fs.mkdirSync(old, { recursive: true });
    fs.writeFileSync(path.join(old, "data.acd"), "old version");
    const info = (await listBackups()).find((b) => b.id === id)!;
    expect(info.content).toEqual([{ kind: "cars", id: car, bytes: 11, currentExists: true }]);

    const res = await restoreBackup(id, { content: [`cars/${car}`] });
    expect(fs.readFileSync(path.join(acRoot, "content", "cars", car, "data.acd"), "utf8")).toBe("old version");
    expect(fs.readFileSync(path.join(acRoot, "panel-backups", res.safetyBackup!, "content", "cars", car, "data.acd"), "utf8")).toBe("x");
    expect(fs.existsSync(path.join(acRoot, "panel-backups", id))).toBe(false);
  });

  it("prunes old backups while keeping the latest ones", async () => {
    const { pruneBackups } = await import("../src/modules/backups/prune.js");
    const { listBackups } = await import("../src/modules/backups/store.js");
    for (const id of ["2025-01-01T00-00-00-000Z", "2025-02-01T00-00-00-000Z"]) {
      fs.mkdirSync(path.join(acRoot, "panel-backups", id));
      fs.writeFileSync(path.join(acRoot, "panel-backups", id, "server_cfg.ini"), "x");
    }
    const before = (await listBackups()).length;
    const dry = await pruneBackups({ keepLatest: 1, olderThanDays: 30, dryRun: true });
    expect(dry.ids).toEqual(["2025-02-01T00-00-00-000Z", "2025-01-01T00-00-00-000Z"]);
    expect((await listBackups()).length).toBe(before);
    await pruneBackups({ keepLatest: 1, olderThanDays: 30, dryRun: false });
    expect((await listBackups()).length).toBe(before - 2);
  });
});
