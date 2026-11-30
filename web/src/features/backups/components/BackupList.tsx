import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/format";
import type { BackupInfo } from "../api";
import {
  backupTitle,
  changedCount,
  contentLabel,
  fileLabel,
  formatWhen,
} from "../lib";

interface Props {
  backups: BackupInfo[];
  onOpen: (b: BackupInfo) => void;
  onDelete: (b: BackupInfo) => void;
}

const PAGE = 15;

export function BackupList({ backups, onOpen, onDelete }: Props) {
  const [showAll, setShowAll] = useState(false);
  if (backups.length === 0)
    return (
      <p className="muted">
        No backups yet. The panel makes one before every change it saves.
      </p>
    );
  return (
    <>
      <ul className="backup-list">
        {(showAll ? backups : backups.slice(0, PAGE)).map((b) => {
          const changed = changedCount(b);
          return (
            <li key={b.id}>
              <button
                type="button"
                className="backup-open"
                onClick={() => onOpen(b)}
              >
                <span className="backup-main">
                  <span className="name">{backupTitle(b)}</span>
                  {changed === 0 ? (
                    <Badge variant="outline">Same as now</Badge>
                  ) : (
                    <Badge variant="secondary">{changed} to restore</Badge>
                  )}
                </span>
                <span className="muted">
                  {[
                    formatWhen(b.createdAt),
                    ...(b.reason ? b.files.map((f) => fileLabel(f.name)) : []),
                    ...b.content.map(contentLabel),
                    formatBytes(b.bytes),
                  ].join(" · ")}
                </span>
              </button>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Delete backup ${b.id}`}
                onClick={() => onDelete(b)}
              >
                <Trash2 />
              </Button>
            </li>
          );
        })}
      </ul>
      {!showAll && backups.length > PAGE && (
        <Button
          variant="outline"
          className="show-all"
          onClick={() => setShowAll(true)}
        >
          Show all {backups.length}
        </Button>
      )}
    </>
  );
}
