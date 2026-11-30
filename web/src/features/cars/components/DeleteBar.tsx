import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/format";

interface Props {
  count: number;
  bytes: number;
  busy: boolean;
  onDelete: () => void;
  onCancel: () => void;
}

export function DeleteBar({ count, bytes, busy, onDelete, onCancel }: Props) {
  return (
    <div className="delete-bar card" role="region" aria-label="Delete several cars">
      <span>
        {count === 0 ? "Pick disabled cars to delete." : `${count} car${count === 1 ? "" : "s"} selected · ${formatBytes(bytes)}`}
      </span>
      <div className="delete-bar-actions">
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant="destructive" onClick={onDelete} disabled={busy || count === 0}>
          {busy ? "Deleting…" : `Delete ${count}`}
        </Button>
      </div>
    </div>
  );
}
