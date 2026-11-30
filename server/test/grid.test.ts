import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { renderEntryList } from "../src/modules/cars/entryList.js";
import { gridWarnings, validateGrid } from "../src/modules/grid/service.js";
import { gridSettingsSchema, parseEntryList, settingsFromEntries } from "../src/modules/grid/settings.js";
import { makeFixture, withAcRoot } from "./helpers.js";

const kubek = { guid: "76561198000000001", name: "Kubek", team: "Debile", model: "a", skin: "red" };

describe("grid", () => {
  it("puts reservations first and applies BoP to every slot of a model", () => {
    const grid = { bop: { a: { ballast: 30, restrictor: 10 } }, reservations: [kubek] };
    const { text, total } = renderEntryList(new Map([["a", 2], ["b", 1]]), "\n", grid);
    expect(total).toBe(3);
    const slots = parseEntryList(text);
    expect(slots[0]).toMatchObject({ model: "a", guid: kubek.guid, name: "Kubek", team: "Debile", skin: "red", ballast: 30, restrictor: 10 });
    expect(slots[1]).toMatchObject({ model: "a", guid: "", ballast: 30 });
    expect(slots[2]).toMatchObject({ model: "b", guid: "", ballast: 0, restrictor: 0 });
    expect(settingsFromEntries(slots)).toEqual(grid);
  });

  it("validates reservations", () => {
    const slots = new Map([["a", 1]]);
    expect(() => validateGrid({ bop: {}, reservations: [kubek, { ...kubek, model: "a" }] }, slots)).toThrow(/twice/);
    expect(() => validateGrid({ bop: {}, reservations: [kubek, { ...kubek, guid: "76561198000000002" }] }, slots)).toThrow(/More reservations/);
    expect(gridWarnings(new Map([["b", 1]]), { bop: {}, reservations: [kubek] })[0]).toMatch(/not on the server/);
    expect(gridSettingsSchema.safeParse({ bop: {}, reservations: [{ ...kubek, guid: "123" }] }).success).toBe(false);
    expect(gridSettingsSchema.parse({ bop: {}, reservations: [{ ...kubek, name: "a;b\n[x]" }] }).reservations[0]!.name).toBe("a b  x");
  });

  it("saves settings and rewrites the entry list with a backup", async () => {
    const root = makeFixture();
    await withAcRoot(root);
    const { saveGrid, getGridState } = await import("../src/modules/grid/service.js");
    const state = await getGridState();
    const model = state.cars[0]!.id;
    await saveGrid({ bop: { [model]: { ballast: 50, restrictor: 0 } }, reservations: [{ ...kubek, model }] });
    const text = fs.readFileSync(path.join(root, "cfg", "entry_list.ini"), "utf8");
    expect(text).toContain(`GUID=${kubek.guid}`);
    expect(text).toContain("BALLAST=50");
    expect((await getGridState()).settings.reservations).toHaveLength(1);
    expect(fs.readdirSync(path.join(root, "panel-backups")).length).toBe(1);
  });
});
