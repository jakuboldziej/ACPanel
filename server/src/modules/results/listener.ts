import dgram from "node:dgram";
import { config } from "../../config.js";
import { getServerKey, readServerCfg } from "../../core/serverCfg.js";
import { fetchServerDetails } from "../server/service.js";
import { importResultFiles } from "./importer.js";
import { getCarInfoPacket, getSessionInfoPacket, parsePacket, type CarEvent, type LapEvent, type PluginEvent, type SessionEvent } from "./protocol.js";
import { appendLaps, type Lap } from "./store.js";

interface Driver {
  name: string;
  guid: string;
  model: string;
}

export interface ListenerState {
  port: number;
  listening: boolean;
  error: string | null;
  lastPacketAt: string | null;
  session: Omit<SessionEvent, "type" | "isNew"> | null;
  lapsRecorded: number;
}

const PENDING_TTL_MS = 10_000;

const state: ListenerState = {
  port: config.udpPluginPort,
  listening: false,
  error: null,
  lastPacketAt: null,
  session: null,
  lapsRecorded: 0,
};
const drivers = new Map<number, Driver>();
const pending: { lap: LapEvent; at: number }[] = [];
let socket: dgram.Socket | null = null;
let listeners: ((lap: Lap) => void)[] = [];

export function listenerState(): ListenerState {
  return { ...state };
}

export function onLap(fn: (lap: Lap) => void): () => void {
  listeners.push(fn);
  return () => (listeners = listeners.filter((l) => l !== fn));
}

async function serverPort(): Promise<number> {
  const ini = await readServerCfg().catch(() => "");
  const port = Number(getServerKey(ini, "UDP_PLUGIN_LOCAL_PORT") ?? 0);
  return Number.isInteger(port) && port > 0 ? port : 0;
}

async function send(packet: Buffer): Promise<void> {
  const port = await serverPort();
  if (!socket || !port) return;
  socket.send(packet, port, "127.0.0.1");
}

async function syncState(): Promise<void> {
  await send(getSessionInfoPacket());
  const details = await fetchServerDetails().catch(() => null);
  const cars = ((details?.players as { Cars?: { IsConnected?: boolean }[] } | undefined)?.Cars ?? []);
  for (const [id, c] of cars.entries()) if (c.IsConnected) await send(getCarInfoPacket(id));
}

function toLap(ev: LapEvent, d: Driver): Lap | null {
  if (!state.session) return null;
  return {
    t: new Date().toISOString(),
    track: state.session.track,
    layout: state.session.layout,
    car: d.model,
    guid: d.guid,
    name: d.name,
    lapMs: ev.lapMs,
    cuts: ev.cuts,
    session: state.session.sessionType,
    src: "live",
  };
}

async function record(ev: LapEvent, d: Driver): Promise<void> {
  const lap = toLap(ev, d);
  if (!lap) return;
  await appendLaps([lap]);
  state.lapsRecorded++;
  for (const fn of listeners) fn(lap);
}

async function flushPending(): Promise<void> {
  const now = Date.now();
  for (let i = pending.length - 1; i >= 0; i--) {
    const p = pending[i]!;
    const d = drivers.get(p.lap.carId);
    if (d) {
      pending.splice(i, 1);
      await record(p.lap, d);
    } else if (now - p.at > PENDING_TTL_MS) {
      pending.splice(i, 1);
      console.warn(`Dropped a ${p.lap.lapMs} ms lap of car ${p.lap.carId}: unknown driver`);
    }
  }
}

export async function handleEvent(ev: PluginEvent): Promise<void> {
  state.lastPacketAt = new Date().toISOString();
  switch (ev.type) {
    case "version":
      drivers.clear();
      await syncState();
      break;
    case "session": {
      const { type: _t, isNew: _n, ...session } = ev;
      state.session = session;
      if (!session.track) await send(getSessionInfoPacket());
      break;
    }
    case "car":
      handleCar(ev);
      await flushPending();
      break;
    case "lap": {
      const d = drivers.get(ev.carId);
      if (!state.session) await send(getSessionInfoPacket());
      if (d && state.session) await record(ev, d);
      else {
        pending.push({ lap: ev, at: Date.now() });
        if (!d) await send(getCarInfoPacket(ev.carId));
        setTimeout(() => void flushPending(), 2000).unref();
      }
      break;
    }
    case "endSession":
      setTimeout(() => void importResultFiles().catch(() => {}), 5000).unref();
      break;
    case "error":
      console.warn("UDP plugin error:", ev.message);
      break;
  }
}

function handleCar(ev: CarEvent): void {
  if (ev.connected && ev.name) drivers.set(ev.carId, { name: ev.name, guid: ev.guid, model: ev.model });
  else drivers.delete(ev.carId);
}

export function startLapListener(): void {
  if (!config.udpPluginPort || socket) return;
  const s = dgram.createSocket("udp4");
  socket = s;
  s.on("error", (e: NodeJS.ErrnoException) => {
    state.listening = false;
    state.error = e.code === "EADDRINUSE" ? `UDP port ${config.udpPluginPort} is already in use` : e.message;
    console.error("Lap listener:", state.error);
    s.close();
    socket = null;
  });
  s.on("message", (msg, rinfo) => {
    if (rinfo.address !== "127.0.0.1") return;
    let ev: PluginEvent | null = null;
    try {
      ev = parsePacket(msg);
    } catch (e) {
      console.warn("Bad UDP plugin packet:", (e as Error).message);
    }
    if (ev) void handleEvent(ev).catch((e: Error) => console.error("Lap listener:", e.message));
  });
  s.bind(config.udpPluginPort, "127.0.0.1", () => {
    state.listening = true;
    state.error = null;
    void syncState().catch(() => {});
  });
}
