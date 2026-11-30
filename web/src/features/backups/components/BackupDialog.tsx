import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useConfirm } from "@/components/confirm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useServer } from "@/features/server/ServerContext";
import { formatBytes } from "@/lib/format";
import { backupsApi, type BackupFile, type BackupInfo } from "../api";
import {
  backupTitle,
  contentKey,
  contentLabel,
  fileLabel,
  formatWhen,
} from "../lib";
import { FileDiff } from "./FileDiff";

const STATUS: Record<
  BackupFile["status"],
  { label: string; variant: "secondary" | "default" | "outline" }
> = {
  same: { label: "Same as now", variant: "outline" },
  changed: { label: "Differs", variant: "default" },
  missing: { label: "Missing now", variant: "secondary" },
};

export function BackupDialog({
  backup,
  onClose,
  onChanged,
}: {
  backup: BackupInfo | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const confirm = useConfirm();
  const server = useServer();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!backup) return;
    const initial = [
      ...backup.files
        .filter((f) => f.status !== "same")
        .map((f) => `file:${f.name}`),
      ...backup.content.map((c) => `content:${contentKey(c)}`),
    ];
    setSelected(new Set(initial));
    setOpen(backup.files.find((f) => f.status === "changed")?.name ?? null);
  }, [backup]);

  if (!backup) return null;

  const toggle = (key: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  async function restore() {
    if (!backup) return;
    const files = backup.files
      .filter((f) => selected.has(`file:${f.name}`))
      .map((f) => f.name);
    const content = backup.content
      .filter((c) => selected.has(`content:${contentKey(c)}`))
      .map(contentKey);
    const what = [
      ...files.map(fileLabel),
      ...backup.content
        .filter((c) => content.includes(contentKey(c)))
        .map(contentLabel),
    ].join(", ");
    const ok = await confirm({
      title: "Restore this backup?",
      description: `${what}\n\nThe current versions are saved as a new backup first, so you can undo this. Restart the server afterwards.`,
      confirmText: "Restore",
    });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await backupsApi.restore(backup.id, { files, content });
      toast.success(
        `Restored ${res.restored.length} item${res.restored.length === 1 ? "" : "s"}. Restart the server to apply.`,
        {
          description: res.safetyBackup
            ? "Previous versions were saved as a new backup."
            : undefined,
        },
      );
      void server.refresh();
      onChanged();
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-3xl backup-dialog">
        <DialogHeader>
          <DialogTitle>{backupTitle(backup)}</DialogTitle>
          <DialogDescription>
            {formatWhen(backup.createdAt)} · {formatBytes(backup.bytes)}
          </DialogDescription>
        </DialogHeader>
        <ul className="backup-items">
          {backup.files.map((f) => (
            <li key={f.name}>
              <div className="backup-item">
                <Checkbox
                  checked={selected.has(`file:${f.name}`)}
                  onCheckedChange={() => toggle(`file:${f.name}`)}
                  aria-label={`Restore ${f.name}`}
                />
                <span className="item-name">
                  {fileLabel(f.name)}
                  <span className="muted mono">{f.name}</span>
                </span>
                <Badge variant={STATUS[f.status].variant}>
                  {STATUS[f.status].label}
                </Badge>
                {f.status !== "missing" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setOpen(open === f.name ? null : f.name)}
                  >
                    {open === f.name ? "Hide changes" : "Show changes"}
                  </Button>
                )}
              </div>
              {open === f.name && <FileDiff backup={backup.id} name={f.name} />}
            </li>
          ))}
          {backup.content.map((c) => (
            <li key={contentKey(c)}>
              <div className="backup-item">
                <Checkbox
                  checked={selected.has(`content:${contentKey(c)}`)}
                  onCheckedChange={() => toggle(`content:${contentKey(c)}`)}
                  aria-label={`Restore ${c.id}`}
                />
                <span className="item-name">
                  {contentLabel(c)}
                  <span className="muted">
                    Previous version · {formatBytes(c.bytes)}
                    {c.kind === "cars_off" ? " · disabled car" : ""}
                  </span>
                </span>
                <Badge variant="secondary">
                  {c.currentExists ? "Swaps with current" : "Not installed now"}
                </Badge>
              </div>
            </li>
          ))}
        </ul>
        {open && (
          <p className="muted diff-legend">
            <span className="del">− current</span>{" "}
            <span className="add">+ backup</span>, what restoring will change.
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            disabled={busy || selected.size === 0}
            onClick={() => void restore()}
          >
            {busy ? "Restoring…" : `Restore ${selected.size} selected`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
