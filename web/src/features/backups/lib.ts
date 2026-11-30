import type { BackupContent, BackupInfo } from "./api";

export type DiffLine = { kind: "same" | "add" | "del"; text: string };
export type DiffRow = DiffLine | { kind: "gap"; count: number };

export function diffLines(from: string, to: string): DiffLine[] {
  const a = from.split(/\r?\n/);
  const b = to.split(/\r?\n/);
  const n = a.length;
  const m = b.length;
  const lcs = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i]![j] =
        a[i] === b[j]
          ? lcs[i + 1]![j + 1]! + 1
          : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ kind: "same", text: a[i]! });
      i++;
      j++;
    } else if (lcs[i + 1]![j]! >= lcs[i]![j + 1]!) {
      out.push({ kind: "del", text: a[i++]! });
    } else {
      out.push({ kind: "add", text: b[j++]! });
    }
  }
  while (i < n) out.push({ kind: "del", text: a[i++]! });
  while (j < m) out.push({ kind: "add", text: b[j++]! });
  return out;
}

export function withContext(lines: DiffLine[], context = 3): DiffRow[] {
  const keep = lines.map(() => false);
  lines.forEach((l, i) => {
    if (l.kind === "same") return;
    for (
      let k = Math.max(0, i - context);
      k <= Math.min(lines.length - 1, i + context);
      k++
    )
      keep[k] = true;
  });
  const out: DiffRow[] = [];
  let skipped = 0;
  lines.forEach((l, i) => {
    if (keep[i]) {
      if (skipped) out.push({ kind: "gap", count: skipped });
      skipped = 0;
      out.push(l);
    } else skipped++;
  });
  if (skipped && out.length) out.push({ kind: "gap", count: skipped });
  return out;
}

const FILE_LABELS: Record<string, string> = {
  "server_cfg.ini": "Server config",
  "entry_list.ini": "Entry list",
  "extra_cfg.yml": "Extra config",
};

export function fileLabel(name: string): string {
  return FILE_LABELS[name] ?? name;
}

export function contentKey(c: BackupContent): string {
  return `${c.kind}/${c.id}`;
}

export function contentLabel(c: BackupContent): string {
  return `${c.kind === "tracks" ? "Track" : "Car"} ${c.id}`;
}

export function backupTitle(b: BackupInfo): string {
  if (b.reason) return b.reason;
  if (b.content.length) return "Mod install";
  return b.files.map((f) => fileLabel(f.name)).join(", ") || "Empty backup";
}

export function changedCount(b: BackupInfo): number {
  return b.files.filter((f) => f.status !== "same").length + b.content.length;
}

export function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
