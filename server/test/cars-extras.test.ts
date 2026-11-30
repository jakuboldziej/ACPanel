import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { acdKey, readAcdEntry } from "../src/core/acd.js";
import { minCspVersion, physicsVersion } from "../src/modules/cars/csp.js";
import { findDuplicates } from "../src/modules/cars/duplicates.js";

function encrypt(folder: string, files: Record<string, string>): Buffer {
  const key = acdKey(folder);
  const parts: Buffer[] = [];
  for (const [name, text] of Object.entries(files)) {
    const head = Buffer.alloc(4);
    head.writeInt32LE(name.length);
    const len = Buffer.alloc(4);
    len.writeInt32LE(text.length);
    const data = Buffer.alloc(text.length * 4);
    [...Buffer.from(text, "latin1")].forEach((b, i) => data.writeInt32LE((b + key[i % key.length]!) & 0xff, i * 4));
    parts.push(head, Buffer.from(name, "latin1"), len, data);
  }
  return Buffer.concat(parts);
}

describe("car extras", () => {
  it("derives the Kunos ACD key from the folder name", () => {
    expect(String.fromCharCode(...acdKey("ks_mazda_mx5_cup"))).toMatch(/^\d+(-\d+){7}$/);
  });

  it("reads one entry from data.acd and detects CSP physics", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "acd-"));
    const file = path.join(dir, "data.acd");
    fs.writeFileSync(file, encrypt("rss_test_car", { "aero.ini": "[HEADER]\nVERSION=1", "car.ini": "[HEADER]\nVERSION=extended-2 ; csp\n\n[INFO]\nSCREEN_NAME=X" }));
    const ini = (await readAcdEntry(file, "rss_test_car", "car.ini"))!.toString("latin1");
    expect(ini).toContain("SCREEN_NAME=X");
    expect(physicsVersion(ini)).toBe("extended-2");
    expect(physicsVersion("[HEADER]\nVERSION=1\n[INFO]\nVERSION=extended")).toBeNull();
    expect(await readAcdEntry(file, "rss_test_car", "missing.ini")).toBeNull();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("parses the minimum CSP version from a description", () => {
    expect(minCspVersion("Great car.<br><br>Minimum CSP Version: 0.2.7")).toBe("0.2.7");
    expect(minCspVersion("Requires nothing special")).toBeNull();
  });

  it("finds cars with the same name in different folders", () => {
    const cars = [
      { id: "a", name: "BMW M3 E30", empty: false, duplicates: [] },
      { id: "b", name: "bmw m3-e30", empty: false, duplicates: [] },
      { id: "c", name: "c", empty: false, duplicates: [] },
    ];
    expect(findDuplicates(cars).map((c) => c.duplicates)).toEqual([["b"], ["a"], []]);
  });
});

describe("bulk car deletion", () => {
  it("deletes disabled cars, refuses enabled ones and removes hidden copies", async () => {
    const { makeFixture, withAcRoot } = await import("./helpers.js");
    const root = makeFixture();
    await withAcRoot(root);
    const { deleteCars, deleteDisabledCopy } = await import("../src/modules/cars/service.js");
    const res = await deleteCars(["abarth500", "bmw_m3_e30", "nope"]);
    expect(res.deleted.map((d) => d.id)).toEqual(["abarth500"]);
    expect(res.failed.map((f) => f.id)).toEqual(["bmw_m3_e30", "nope"]);
    expect(fs.existsSync(path.join(root, "content", "cars_off", "abarth500"))).toBe(false);

    fs.mkdirSync(path.join(root, "content", "cars_off", "bmw_m3_e30"));
    fs.writeFileSync(path.join(root, "content", "cars_off", "bmw_m3_e30", "data.acd"), "old");
    await deleteDisabledCopy("bmw_m3_e30");
    expect(fs.existsSync(path.join(root, "content", "cars_off", "bmw_m3_e30"))).toBe(false);
    expect(fs.existsSync(path.join(root, "content", "cars", "bmw_m3_e30"))).toBe(true);
    await expect(deleteDisabledCopy("ks_nissan_skyline_r34")).rejects.toMatchObject({ status: 409 });
  });
});
