import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { resultsApi, type SessionSummary } from "../api";
import { SESSION_LABEL, comboLabel, formatDate } from "../lib";
import { SessionDialog } from "./SessionDialog";

export function SessionList({ refreshKey }: { refreshKey: number }) {
  const [sessions, setSessions] = useState<SessionSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    resultsApi.sessions().then(setSessions, (e: Error) => setError(e.message));
  }, [refreshKey]);

  const withLaps = sessions?.filter((s) => s.laps > 0) ?? [];

  return (
    <section className="card results-card">
      <div className="section-head">
        <h3>Session results</h3>
        <span className="muted">From the results folder, written when a session ends</span>
      </div>
      {error && <div className="msg err">{error}</div>}
      {sessions && withLaps.length === 0 && <p className="muted">No finished sessions with laps yet.</p>}
      <ul className="session-list">
        {withLaps.map((s) => (
          <li key={s.file}>
            <button type="button" onClick={() => setOpen(s.file)}>
              <span className="session-main">
                <Badge variant={s.type === "race" ? "default" : "secondary"}>{SESSION_LABEL[s.type]}</Badge>
                <span className="name">{comboLabel(s.track, s.layout)}</span>
              </span>
              <span className="muted">
                {[formatDate(s.endedAt), `${s.drivers} drivers`, `${s.laps} laps`, s.winner && `${s.type === "race" ? "winner" : "fastest"}: ${s.winner}`]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <SessionDialog file={open} onClose={() => setOpen(null)} />
    </section>
  );
}
