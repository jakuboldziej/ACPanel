import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useConfirm } from "@/components/confirm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBytes } from "@/lib/format";
import { backupsApi, type PruneQuery } from "../api";

export function PruneCard({
  count,
  onChanged,
}: {
  count: number;
  onChanged: () => void;
}) {
  const confirm = useConfirm();
  const [query, setQuery] = useState<PruneQuery>({
    keepLatest: 20,
    olderThanDays: 30,
  });
  const [preview, setPreview] = useState<{
    ids: string[];
    freedBytes: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      backupsApi.prune(query, true).then(setPreview, () => setPreview(null));
    }, 250);
    return () => clearTimeout(t);
  }, [query, count]);

  const set =
    (key: keyof PruneQuery) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setQuery({
        ...query,
        [key]: Math.max(0, Number.parseInt(e.target.value, 10) || 0),
      });

  async function prune() {
    if (!preview?.ids.length) return;
    const ok = await confirm({
      title: `Delete ${preview.ids.length} backup${preview.ids.length === 1 ? "" : "s"}?`,
      description: `Frees ${formatBytes(preview.freedBytes)}. This cannot be undone.`,
      confirmText: "Delete",
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await backupsApi.prune(query, false);
      toast.success(
        `Deleted ${res.ids.length} backups, freed ${formatBytes(res.freedBytes)}.`,
      );
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card backups-card">
      <div className="section-head">
        <h3>Clean up</h3>
      </div>
      <div className="prune-row">
        <label>
          Keep the latest
          <Input
            className="w-20"
            type="number"
            min={0}
            value={query.keepLatest}
            onChange={set("keepLatest")}
          />
        </label>
        <label>
          and delete the rest older than
          <Input
            className="w-20"
            type="number"
            min={0}
            value={query.olderThanDays}
            onChange={set("olderThanDays")}
          />
          days
        </label>
        <Button
          variant="destructive"
          disabled={busy || !preview?.ids.length}
          onClick={() => void prune()}
        >
          {preview?.ids.length
            ? `Delete ${preview.ids.length} (${formatBytes(preview.freedBytes)})`
            : "Nothing to delete"}
        </Button>
      </div>
    </section>
  );
}
