import { useEffect, useMemo, useState } from "react";
import { backupsApi, type FilePreview } from "../api";
import { diffLines, withContext } from "../lib";

export function FileDiff({ backup, name }: { backup: string; name: string }) {
  const [data, setData] = useState<FilePreview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    backupsApi
      .file(backup, name)
      .then(setData, (e: Error) => setError(e.message));
  }, [backup, name]);

  const rows = useMemo(
    () => (data ? withContext(diffLines(data.current ?? "", data.backup)) : []),
    [data],
  );

  if (error) return <div className="msg err">{error}</div>;
  if (!data) return <p className="muted">Loading…</p>;
  if (data.current === null)
    return (
      <p className="muted">
        The file does not exist now. Restoring creates it.
      </p>
    );
  if (rows.length === 0)
    return <p className="muted">Same as the current file.</p>;

  return (
    <pre className="file-diff" aria-label={`Changes in ${name}`}>
      {rows.map((r, i) =>
        r.kind === "gap" ? (
          <span key={i} className="gap">
            {`… ${r.count} unchanged line${r.count === 1 ? "" : "s"}`}
          </span>
        ) : (
          <span key={i} className={r.kind}>
            {`${r.kind === "add" ? "+" : r.kind === "del" ? "−" : " "} ${r.text}`}
          </span>
        ),
      )}
    </pre>
  );
}
