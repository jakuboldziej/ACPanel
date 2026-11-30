import { useState } from "react";
import { toast } from "sonner";
import { useConfirm } from "@/components/confirm";
import { formatBytes } from "@/lib/format";
import { backupsApi, type BackupInfo } from "./api";
import { BackupDialog } from "./components/BackupDialog";
import { BackupList } from "./components/BackupList";
import { PruneCard } from "./components/PruneCard";
import { useBackups } from "./hooks/useBackups";
import { backupTitle, formatWhen } from "./lib";
import "./backups.css";

export function BackupsPage() {
  const confirm = useConfirm();
  const { backups, totalBytes, error, reload } = useBackups();
  const [open, setOpen] = useState<BackupInfo | null>(null);

  async function remove(b: BackupInfo) {
    const ok = await confirm({
      title: "Delete this backup?",
      description: `${backupTitle(b)} from ${formatWhen(b.createdAt)}, ${formatBytes(b.bytes)}.\n\nThis cannot be undone.`,
      confirmText: "Delete",
      destructive: true,
    });
    if (!ok) return;
    try {
      const res = await backupsApi.remove(b.id);
      toast.success(`Backup deleted, freed ${formatBytes(res.freedBytes)}.`);
      void reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  if (!backups) return <p className="muted">{error ?? "Loading…"}</p>;

  return (
    <div className="backups">
      <section className="card backups-card">
        <div className="section-head">
          <h3>Backups</h3>
          <span className="muted">
            {backups.length} backup{backups.length === 1 ? "" : "s"} ·{" "}
            {formatBytes(totalBytes)}
          </span>
        </div>
        <p className="muted intro">
          Made automatically before every change the panel saves and before
          replacing a mod. Restoring saves the current versions first, so it can
          be undone.
        </p>
        {error && <div className="msg err">{error}</div>}
        <BackupList
          backups={backups}
          onOpen={setOpen}
          onDelete={(b) => void remove(b)}
        />
      </section>
      {backups.length > 0 && (
        <PruneCard count={backups.length} onChanged={() => void reload()} />
      )}
      <BackupDialog
        backup={open}
        onClose={() => setOpen(null)}
        onChanged={() => void reload()}
      />
    </div>
  );
}
