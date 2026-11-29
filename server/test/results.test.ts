import dgram from "node:dgram";
import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { makeFixture, withAcRoot } from "./helpers.js";
import { parsePacket } from "../src/modules/results/protocol.js";
import { buildLeaderboard, periodStart } from "../src/modules/results/leaderboard.js";
import type { Lap } from "../src/modules/results/store.js";

class Writer {
  parts: Buffer[] = [];
  u8(v: number) { this.parts.push(Buffer.from([v])); return this; }
  u16(v: number) { const b = Buffer.alloc(2); b.writeUInt16LE(v); this.parts.push(b); return this; }
  u32(v: number) { const b = Buffer.alloc(4); b.writeUInt32LE(v); this.parts.push(b); return this; }
  i32(v: number) { const b = Buffer.alloc(4); b.writeInt32LE(v); this.parts.push(b); return this; }
  f32(v: number) { const b = Buffer.alloc(4); b.writeFloatLE(v); this.parts.push(b); return this; }
  str(s: string) { const b = Buffer.from(s, "utf8"); return this.u8(b.length).raw(b); }
  strW(s: string) { const cps = [...s].map((c) => c.codePointAt(0)!); this.u8(cps.length); for (const c of cps) this.u32(c); return this; }
  raw(b: Buffer) { this.parts.push(b); return this; }
  done() { return Buffer.concat(this.parts); }
}

const sessionPacket = (track: string, layout: string, type: number, id = 0x32) =>
  new Writer().u8(id).u8(4).u8(0).u8(0).u8(3).strW("AC Debile").str(track).str(layout).str("Practice").u8(type)
    .u16(120).u16(0).u16(30).u8(22).u8(30).strW("3_clear").i32(-1000).done();
const connectPacket = (carId: number, name: string, guid: string, model: string) =>
  new Writer().u8(0x33).strW(name).strW(guid).u8(carId).str(model).str("red").done();
const lapPacket = (carId: number, lapMs: number, cuts: number) =>
  new Writer().u8(0x49).u8(carId).u32(lapMs).u8(cuts).u8(2)
    .u8(carId).u32(lapMs).u16(1).u8(1).u8(0).u32(0).u16(0).u8(0).f32(0.98).done();

describe("UDP plugin protocol", () => {
  it("parses session, connection, car info and lap packets", () => {
    expect(parsePacket(sessionPacket("csp/2144/../ks_nordschleife", "nordschleife", 1))).toEqual({
      type: "session", isNew: true, track: "ks_nordschleife", layout: "nordschleife", name: "Practice", sessionType: "practice",
    });
    expect(parsePacket(connectPacket(3, "Kubek 🏁", "76561198236243638", "ks_bmw_m4"))).toEqual({
      type: "car", carId: 3, connected: true, name: "Kubek 🏁", guid: "76561198236243638", model: "ks_bmw_m4",
    });
    const info = new Writer().u8(0x36).u8(5).u8(1).strW("bmw_m3_e30").strW("red").strW("Masiu").strW("").strW("765611").done();
    expect(parsePacket(info)).toEqual({ type: "car", carId: 5, connected: true, name: "Masiu", guid: "765611", model: "bmw_m3_e30" });
    const lap = parsePacket(lapPacket(3, 145_581, 0));
    expect(lap).toMatchObject({ type: "lap", carId: 3, lapMs: 145_581, cuts: 0 });
    expect(parsePacket(new Writer().u8(0x38).u8(4).done())).toEqual({ type: "version", version: 4 });
    expect(parsePacket(Buffer.from([0x99]))).toBeNull();
    expect(() => parsePacket(Buffer.from([0x33, 5]))).toThrow();
  });
});

const lap = (over: Partial<Lap>): Lap => ({
  t: "2026-11-20T18:00:00.000Z", track: "spa", layout: "", car: "ks_ferrari_488_gt3", guid: "1", name: "A",
  lapMs: 140_000, cuts: 0, session: "practice", src: "live", ...over,
});

describe("leaderboard", () => {
  const laps = [
    lap({ guid: "1", name: "A", lapMs: 140_000 }),
    lap({ guid: "1", name: "A2", lapMs: 138_500, t: "2026-11-27T18:00:00.000Z" }),
    lap({ guid: "1", lapMs: 130_000, cuts: 2 }),
    lap({ guid: "2", name: "B", lapMs: 139_000, car: "ks_porsche_911_gt3_rs" }),
    lap({ guid: "3", name: "C", lapMs: 137_000, track: "monza" }),
    lap({ guid: "", name: "Offline", lapMs: 141_000 }),
  ];
  const now = new Date("2026-11-29T12:00:00");

  it("ranks the best valid lap per driver with gaps", () => {
    const rows = buildLeaderboard(laps, { track: "spa", layout: "", period: "all", includeHidden: true }, new Set(), now);
    expect(rows.map((r) => [r.name, r.lapMs, r.gapMs, r.validLaps])).toEqual([
      ["A2", 138_500, null, 2],
      ["B", 139_000, 500, 1],
      ["Offline", 141_000, 2_500, 1],
    ]);
    expect(rows[2]!.driver).toBe("name:Offline");
  });

  it("filters by car, period and hidden drivers", () => {
    const byCar = buildLeaderboard(laps, { track: "spa", layout: "", car: "ks_porsche_911_gt3_rs", period: "all", includeHidden: true }, new Set(), now);
    expect(byCar.map((r) => r.name)).toEqual(["B"]);
    const week = buildLeaderboard(laps, { track: "spa", layout: "", period: "week", includeHidden: true }, new Set(), now);
    expect(week.map((r) => r.name)).toEqual(["A2"]);
    const pub = buildLeaderboard(laps, { track: "spa", layout: "", period: "all", includeHidden: false }, new Set(["1"]), now);
    expect(pub.map((r) => r.name)).toEqual(["B", "Offline"]);
  });

  it("starts weeks on Monday and months on the 1st", () => {
    expect(periodStart("week", new Date(2026, 10, 29, 12))).toEqual(new Date(2026, 10, 23));
    expect(periodStart("week", new Date(2026, 10, 23, 1))).toEqual(new Date(2026, 10, 23));
    expect(periodStart("month", new Date(2026, 10, 29))).toEqual(new Date(2026, 10, 1));
    expect(periodStart("all")).toBeNull();
  });
});

describe("results storage", () => {
  let acRoot: string;
  beforeAll(async () => {
    acRoot = makeFixture();
    await withAcRoot(acRoot);
    process.env.ACSERVER_UNIT = "";
    const results = path.join(acRoot, "results");
    fs.mkdirSync(results, { recursive: true });
    fs.writeFileSync(path.join(results, "2026_11_23_23_17_RACE.json"), JSON.stringify({
      TrackName: "spa", TrackConfig: "", Type: "RACE",
      Result: [
        { DriverName: "bbKubek", DriverGuid: "1", CarId: 0, CarModel: "ks_nissan_gtr_gt3", BestLap: 145_581, TotalTime: 792_614 },
        { DriverName: "DUHAST", DriverGuid: "2", CarId: 1, CarModel: "ks_nissan_gtr_gt3", BestLap: 150_000, TotalTime: 800_000 },
        { DriverName: "", DriverGuid: "", CarId: 2, CarModel: "bmw_m3_e30", BestLap: 999_999_999, TotalTime: 0 },
      ],
      Laps: [
        { DriverName: "bbKubek", DriverGuid: "1", CarId: 0, CarModel: "ks_nissan_gtr_gt3", Timestamp: 100_000, LapTime: 145_581, Sectors: [1, 2, 3], Cuts: 0 },
        { DriverName: "DUHAST", DriverGuid: "2", CarId: 1, CarModel: "ks_nissan_gtr_gt3", Timestamp: 110_000, LapTime: 150_000, Sectors: [], Cuts: 1 },
      ],
    }));
    fs.writeFileSync(path.join(results, "broken.json"), "{");
  });

  it("imports result files once and lists sessions", async () => {
    const { importResultFiles } = await import("../src/modules/results/importer.js");
    expect(await importResultFiles()).toBe(2);
    expect(await importResultFiles()).toBe(0);
    const { listSessions, sessionDetails } = await import("../src/modules/results/resultFiles.js");
    const sessions = await listSessions(10);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ type: "race", track: "spa", drivers: 2, laps: 2, winner: "bbKubek" });
    const d = await sessionDetails("2026_11_23_23_17_RACE.json");
    expect(d.classification.map((r) => [r.pos, r.name, r.gapMs])).toEqual([[1, "bbKubek", null], [2, "DUHAST", 7_386]]);
    await expect(sessionDetails("../x.json")).rejects.toThrow(/Invalid/);
    const { leaderboard } = await import("../src/modules/results/leaderboard.js");
    expect((await leaderboard({ track: "spa", layout: "", period: "all", includeHidden: true })).map((r) => r.name)).toEqual(["bbKubek"]);
  });

  it("records live laps from the UDP plugin and dedupes the result file afterwards", async () => {
    const { config } = await import("../src/config.js");
    const server = dgram.createSocket("udp4");
    await new Promise<void>((r) => server.bind(0, "127.0.0.1", () => r()));
    const serverPort = server.address().port;
    const cfgPath = config.serverCfg;
    fs.writeFileSync(cfgPath, fs.readFileSync(cfgPath, "utf8").replace("[SERVER]", `[SERVER]\nUDP_PLUGIN_LOCAL_PORT=${serverPort}`));
    const requests: number[] = [];
    server.on("message", (m) => requests.push(m[0]!));

    const { handleEvent, listenerState, startLapListener } = await import("../src/modules/results/listener.js");
    (config as { udpPluginPort: number }).udpPluginPort = 0;
    startLapListener();
    await handleEvent(parsePacket(sessionPacket("spa", "", 3))!);
    await handleEvent(parsePacket(connectPacket(0, "bbKubek", "1", "ks_nissan_gtr_gt3"))!);
    await handleEvent(parsePacket(lapPacket(0, 144_000, 0))!);
    await handleEvent(parsePacket(lapPacket(7, 150_000, 0))!);
    await handleEvent(parsePacket(new Writer().u8(0x36).u8(7).u8(1).strW("bmw_m3_e30").strW("").strW("Late").strW("").strW("9").done())!);
    expect(listenerState()).toMatchObject({ lapsRecorded: 2, session: { track: "spa", sessionType: "race" } });

    const { allLaps } = await import("../src/modules/results/store.js");
    const live = (await allLaps()).filter((l) => l.src === "live");
    expect(live.map((l) => [l.name, l.car, l.lapMs])).toEqual([["bbKubek", "ks_nissan_gtr_gt3", 144_000], ["Late", "bmw_m3_e30", 150_000]]);
    expect(fs.readdirSync(config.lapsDir).some((f) => /^\d{4}-\d{2}\.jsonl$/.test(f))).toBe(true);

    const name = `${new Date().toISOString().slice(0, 16).replace(/[-T:]/g, "_")}_RACE.json`;
    fs.writeFileSync(path.join(acRoot, "results", name), JSON.stringify({
      TrackName: "spa", TrackConfig: "", Type: "RACE", Result: [],
      Laps: [{ DriverName: "bbKubek", DriverGuid: "1", CarId: 0, CarModel: "ks_nissan_gtr_gt3", Timestamp: 1, LapTime: 144_000, Cuts: 0 }],
    }));
    const { importResultFiles } = await import("../src/modules/results/importer.js");
    expect(await importResultFiles()).toBe(0);
    server.close();
  });

  it("enables lap recording in server_cfg and extra_cfg", async () => {
    const { config } = await import("../src/config.js");
    (config as { udpPluginPort: number }).udpPluginPort = 12000;
    const ini = fs.readFileSync(config.serverCfg, "utf8").replace(/UDP_PLUGIN_LOCAL_PORT=\d+/, "UDP_PLUGIN_LOCAL_PORT=0");
    fs.writeFileSync(config.serverCfg, ini.replace("[SERVER]", "[SERVER]\nUDP_PLUGIN_ADDRESS=127.0.0.1:9999"));
    const { enableRecording, recordingStatus } = await import("../src/modules/results/recording.js");
    expect((await recordingStatus()).conflict).toMatch(/9999/);
    await expect(enableRecording(false)).rejects.toThrow(/already set/);
    await enableRecording(true);
    const s = await recordingStatus();
    expect(s).toMatchObject({ configured: true, conflict: null, configuredAddress: "127.0.0.1:12000" });
    expect(fs.readFileSync(config.serverCfg, "utf8")).toMatch(/UDP_PLUGIN_LOCAL_PORT=12001/);
    expect(fs.readFileSync(config.extraCfg, "utf8")).toMatch(/EnableLegacyPluginInterface: true/);
  });
});
