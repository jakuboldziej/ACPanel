export const SESSION_TYPES = ["booking", "practice", "qualify", "race"] as const;
export type SessionType = (typeof SESSION_TYPES)[number];

export interface SessionEvent {
  type: "session";
  isNew: boolean;
  track: string;
  layout: string;
  name: string;
  sessionType: SessionType;
}

export interface CarEvent {
  type: "car";
  carId: number;
  connected: boolean;
  name: string;
  guid: string;
  model: string;
}

export interface LapEvent {
  type: "lap";
  carId: number;
  lapMs: number;
  cuts: number;
  grip: number | null;
}

export type PluginEvent =
  | SessionEvent
  | CarEvent
  | LapEvent
  | { type: "version"; version: number }
  | { type: "endSession" }
  | { type: "error"; message: string };

const ID = {
  newSession: 0x32,
  newConnection: 0x33,
  closedConnection: 0x34,
  carInfo: 0x36,
  endSession: 0x37,
  version: 0x38,
  sessionInfo: 0x3b,
  error: 0x3c,
  lapCompleted: 0x49,
  getCarInfo: 0xc9,
  getSessionInfo: 0xcc,
} as const;

class Reader {
  private pos = 0;
  constructor(private readonly buf: Buffer) {}

  u8(): number {
    return this.buf.readUInt8(this.pos++);
  }
  u16(): number {
    const v = this.buf.readUInt16LE(this.pos);
    this.pos += 2;
    return v;
  }
  u32(): number {
    const v = this.buf.readUInt32LE(this.pos);
    this.pos += 4;
    return v;
  }
  i32(): number {
    const v = this.buf.readInt32LE(this.pos);
    this.pos += 4;
    return v;
  }
  f32(): number {
    const v = this.buf.readFloatLE(this.pos);
    this.pos += 4;
    return v;
  }
  str(): string {
    const len = this.u8();
    if (this.pos + len > this.buf.length) throw new RangeError("String out of bounds");
    const v = this.buf.toString("utf8", this.pos, this.pos + len);
    this.pos += len;
    return v;
  }
  strW(): string {
    const len = this.u8();
    let v = "";
    for (let i = 0; i < len; i++) v += String.fromCodePoint(this.u32());
    return v;
  }
  remaining(): number {
    return this.buf.length - this.pos;
  }
}

function sessionType(n: number): SessionType {
  return SESSION_TYPES[n] ?? "practice";
}

export function trackId(track: string): string {
  return track.split("/").filter(Boolean).pop() ?? track;
}

export function parsePacket(buf: Buffer): PluginEvent | null {
  if (buf.length === 0) return null;
  const r = new Reader(buf);
  const id = r.u8();
  switch (id) {
    case ID.version:
      return { type: "version", version: r.u8() };
    case ID.newSession:
    case ID.sessionInfo: {
      r.u8();
      r.u8();
      r.u8();
      r.u8();
      r.strW();
      const track = trackId(r.str());
      const layout = r.str();
      const name = r.str();
      return { type: "session", isNew: id === ID.newSession, track, layout, name, sessionType: sessionType(r.u8()) };
    }
    case ID.newConnection:
    case ID.closedConnection: {
      const name = r.strW();
      const guid = r.strW();
      const carId = r.u8();
      const model = r.str();
      return { type: "car", carId, connected: id === ID.newConnection, name, guid, model };
    }
    case ID.carInfo: {
      const carId = r.u8();
      const connected = r.u8() !== 0;
      const model = r.strW();
      r.strW();
      const name = r.strW();
      r.strW();
      const guid = r.strW();
      return { type: "car", carId, connected, name, guid, model };
    }
    case ID.lapCompleted: {
      const carId = r.u8();
      const lapMs = r.u32();
      const cuts = r.u8();
      const count = r.u8();
      for (let i = 0; i < count; i++) {
        r.u8();
        r.u32();
        r.u16();
        r.u8();
      }
      const grip = r.remaining() >= 4 ? r.f32() : null;
      return { type: "lap", carId, lapMs, cuts, grip };
    }
    case ID.endSession:
      return { type: "endSession" };
    case ID.error:
      return { type: "error", message: r.strW() };
    default:
      return null;
  }
}

export function getCarInfoPacket(carId: number): Buffer {
  return Buffer.from([ID.getCarInfo, carId]);
}

export function getSessionInfoPacket(index = -1): Buffer {
  const b = Buffer.alloc(3);
  b.writeUInt8(ID.getSessionInfo, 0);
  b.writeInt16LE(index, 1);
  return b;
}
