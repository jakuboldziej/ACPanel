import fs from "node:fs";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeFixture, withAcRoot } from "./helpers.js";

let base = "";
let close: () => void = () => {};

describe("public API", () => {
  let acRoot: string;
  beforeAll(async () => {
    acRoot = makeFixture();
    await withAcRoot(acRoot);
    process.env.ACSERVER_UNIT = "";
    process.env.ADMIN_PASSWORD_HASH ||= "x";
    const preview = path.join(acRoot, "content", "cars", "ks_mazda_mx5_cup", "skins", "red");
    fs.mkdirSync(preview, { recursive: true });
    fs.writeFileSync(path.join(preview, "preview.jpg"), "jpg");
    const { createApp } = await import("../src/app.js");
    const server = createApp().listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    close = () => server.close();
  });
  afterAll(() => close());

  it("lists only cars configured on the server and serves their images", async () => {
    const ini = fs.readFileSync(path.join(acRoot, "cfg", "server_cfg.ini"), "utf8");
    const configured = /^CARS=(.*)$/m.exec(ini)![1]!.split(";").filter(Boolean);
    const cars = (await (await fetch(`${base}/api/public/cars`)).json()) as { id: string; hasImage: boolean }[];
    expect(cars.map((c) => c.id).sort()).toEqual(configured.filter((id) => fs.existsSync(path.join(acRoot, "content", "cars", id))).sort());
    const mx5 = cars.find((c) => c.id === "ks_mazda_mx5_cup");
    if (mx5) {
      expect(mx5.hasImage).toBe(true);
      expect((await fetch(`${base}/api/public/cars/ks_mazda_mx5_cup/image`)).status).toBe(200);
    }
    const notOnServer = fs.readdirSync(path.join(acRoot, "content", "cars")).find((id) => !configured.includes(id));
    if (notOnServer) expect((await fetch(`${base}/api/public/cars/${notOnServer}/image`)).status).toBe(404);
    expect((await fetch(`${base}/api/public/cars/..%2F..%2Fcfg/image`)).status).toBe(404);
  });

  it("does not expose the server IP or Steam IDs", async () => {
    const status = await (await fetch(`${base}/api/public/status`)).text();
    expect(status).not.toMatch(/\b\d{1,3}(\.\d{1,3}){3}\b/);
    expect(status).not.toMatch(/7656\d{13}/);
    expect((await fetch(`${base}/api/public/join`, { redirect: "manual" })).status).toBe(503);
    const board = await fetch(`${base}/api/public/leaderboard?track=spa`);
    expect(board.status).toBe(200);
  });
});
