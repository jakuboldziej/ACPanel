import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { resultsApi, type SessionDetails } from "../api";
import { SESSION_LABEL, comboLabel, formatDate, formatGap, formatLap } from "../lib";

export function SessionDialog({ file, onClose }: { file: string | null; onClose: () => void }) {
  const [data, setData] = useState<SessionDetails | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setData(null);
    setError(null);
    if (file) resultsApi.session(file).then(setData, (e: Error) => setError(e.message));
  }, [file]);

  const race = data?.type === "race";

  return (
    <Dialog open={file !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-3xl session-dialog">
        <DialogHeader>
          <DialogTitle>{data ? `${SESSION_LABEL[data.type]} · ${comboLabel(data.track, data.layout)}` : "Session"}</DialogTitle>
          <DialogDescription>{data ? formatDate(data.endedAt) : (error ?? "Loading…")}</DialogDescription>
        </DialogHeader>
        {data && (
          <div className="session-body">
            <div className="table-wrap">
              <table className="results-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Driver</th>
                    <th className="hide-sm">Car</th>
                    <th className="num">Laps</th>
                    {race && <th className="num">Total</th>}
                    <th className="num">Best lap</th>
                    <th className="num">Gap</th>
                  </tr>
                </thead>
                <tbody>
                  {data.classification.map((r) => (
                    <tr key={`${r.pos}-${r.name}`}>
                      <td className="pos">{r.pos}</td>
                      <td className="driver">
                        {r.name}
                        <span className="sub">{r.carName}</span>
                      </td>
                      <td className="car hide-sm">{r.carName}</td>
                      <td className="num">{r.laps}</td>
                      {race && <td className="num mono">{formatLap(r.totalMs)}</td>}
                      <td className="num mono">{formatLap(r.bestLapMs)}</td>
                      <td className="num mono muted">{formatGap(r.gapMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.laps.length > 0 && (
              <details className="lap-details">
                <summary>All laps ({data.laps.length})</summary>
                <div className="table-wrap">
                  <table className="results-table">
                    <thead>
                      <tr>
                        <th>Driver</th>
                        <th className="num">Lap</th>
                        <th className="num hide-sm">Sectors</th>
                        <th className="num">Cuts</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.laps.map((l, i) => (
                        <tr key={i} className={l.cuts > 0 ? "is-hidden" : ""}>
                          <td className="driver">{l.name}</td>
                          <td className="num mono">{formatLap(l.lapMs)}</td>
                          <td className="num mono muted hide-sm">{l.sectorsMs.map((s) => formatLap(s)).join(" / ")}</td>
                          <td className="num">{l.cuts || ""}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
