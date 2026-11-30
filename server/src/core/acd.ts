import fs from "node:fs/promises";

export function acdKey(folder: string): number[] {
  const s = [...folder.toLowerCase()].map((c) => c.charCodeAt(0));
  const n = s.length;
  const at = (i: number) => s[i]!;
  let k1 = 0;
  for (const c of s) k1 = (k1 + c) | 0;
  let k2 = 0;
  for (let i = 0; i < n - 1; i += 2) k2 = (Math.imul(k2, at(i)) - at(i + 1)) | 0;
  let k3 = 0;
  for (let i = 1; i < n - 3; i += 3) {
    k3 = Math.imul(k3, at(i));
    k3 = Math.trunc(k3 / (at(i + 1) + 27)) | 0;
    k3 = (k3 - 27 - at(i - 1)) | 0;
  }
  let k4 = 5763;
  for (let i = 1; i < n; i++) k4 = (k4 - at(i)) | 0;
  let k5 = 66;
  for (let i = 1; i < n - 4; i += 4) k5 = (Math.imul(Math.imul(at(i) + 15, k5), at(i - 1) + 15) + 22) | 0;
  let k6 = 101;
  for (let i = 0; i < n - 2; i += 2) k6 = (k6 - at(i)) | 0;
  let k7 = 171;
  for (let i = 0; i < n - 2; i += 2) k7 = k7 % at(i);
  let k8 = 171;
  for (let i = 0; i < n - 1; i++) k8 = (Math.trunc(k8 / at(i)) + at(i + 1)) | 0;
  const text = [k1, k2, k3, k4, k5, k6, k7, k8].map((k) => String(k & 0xff)).join("-");
  return [...text].map((c) => c.charCodeAt(0));
}

export async function readAcdEntry(file: string, folder: string, entry: string): Promise<Buffer | null> {
  const buf = await fs.readFile(file);
  const key = acdKey(folder);
  let p = buf.length >= 8 && buf.readInt32LE(0) === -1111 ? 8 : 0;
  const wanted = entry.toLowerCase();
  while (p + 8 <= buf.length) {
    const nameLen = buf.readInt32LE(p);
    if (nameLen < 0 || p + 4 + nameLen + 4 > buf.length) return null;
    const name = buf.toString("latin1", p + 4, p + 4 + nameLen);
    p += 4 + nameLen;
    const dataLen = buf.readInt32LE(p);
    p += 4;
    if (dataLen < 0 || p + dataLen * 4 > buf.length) return null;
    if (name.toLowerCase() === wanted) {
      const out = Buffer.alloc(dataLen);
      for (let i = 0; i < dataLen; i++) out[i] = (buf[p + i * 4]! - key[i % key.length]!) & 0xff;
      return out;
    }
    p += dataLen * 4;
  }
  return null;
}
