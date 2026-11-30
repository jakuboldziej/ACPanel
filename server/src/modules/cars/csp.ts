import fs from "node:fs/promises";
import path from "node:path";
import { readAcdEntry } from "../../core/acd.js";
import { exists } from "../../core/fsutil.js";

export interface CarCsp {
  required: boolean;
  physics: string | null;
  minVersion: string | null;
  extras: boolean;
}

const cache = new Map<string, { stamp: string; physics: string | null }>();

async function carPhysics(dir: string): Promise<string | null> {
  const acd = path.join(dir, "data.acd");
  const stat = await fs.stat(acd).catch(() => null);
  if (!stat?.isFile()) {
    const ini = await fs.readFile(path.join(dir, "data", "car.ini"), "latin1").catch(() => "");
    return physicsVersion(ini);
  }
  const stamp = `${stat.size}:${stat.mtimeMs}`;
  const hit = cache.get(acd);
  if (hit?.stamp === stamp) return hit.physics;
  const data = await readAcdEntry(acd, path.basename(dir), "car.ini").catch(() => null);
  const physics = physicsVersion(data?.toString("latin1") ?? "");
  cache.set(acd, { stamp, physics });
  return physics;
}

export function physicsVersion(ini: string): string | null {
  const header = ini.match(/^\s*\[HEADER\]([\s\S]*?)(?=^\s*\[|(?![\s\S]))/im)?.[1] ?? "";
  const version = header.match(/^\s*VERSION\s*=\s*([^\s;]+)/im)?.[1] ?? null;
  return version && /^extended/i.test(version) ? version.toLowerCase() : null;
}

export function minCspVersion(description: string | null): string | null {
  return description?.match(/(?:minimum|min\.?|required)\s+csp(?:\s+version)?\s*[:=]?\s*v?(\d+(?:\.\d+){1,3})/i)?.[1] ?? null;
}

export async function carCsp(dir: string, description: string | null): Promise<CarCsp> {
  const [physics, extras] = await Promise.all([carPhysics(dir), exists(path.join(dir, "extension", "ext_config.ini"))]);
  const minVersion = minCspVersion(description);
  return { required: physics !== null || minVersion !== null, physics, minVersion, extras };
}

export async function skinCount(dir: string): Promise<number> {
  const entries = await fs.readdir(path.join(dir, "skins"), { withFileTypes: true }).catch(() => []);
  return entries.filter((e) => e.isDirectory()).length;
}
