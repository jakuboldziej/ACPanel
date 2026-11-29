import { EyeIcon, EyeOffIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { resultsApi, type Period } from "../api";
import { useLeaderboard } from "../hooks/useLeaderboard";
import { PERIOD_LABEL as PERIODS } from "@/lib/laps";
import { comboLabel, formatDate, formatGap, formatLap } from "../lib";


interface Props {
  current: { track: string; layout: string } | null;
  refreshKey: number;
}

export function LeaderboardCard({ current, refreshKey }: Props) {
  const lb = useLeaderboard(current, refreshKey);
  const f = lb.filter;
  const combo = f ? lb.combos.find((c) => c.track === f.track && c.layout === f.layout) : undefined;

  async function toggleHidden(driver: string, name: string, hidden: boolean) {
    try {
      await resultsApi.setHidden(driver, hidden);
      toast.success(hidden ? `${name} is hidden on the public page` : `${name} is shown on the public page`);
      void lb.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <section className="card results-card">
      <div className="section-head">
        <h3>Lap records</h3>
        <span className="muted">Best valid lap per driver (laps with cuts do not count)</span>
      </div>
      {!f ? (
        <p className="muted">{lb.error ?? "No laps recorded yet."}</p>
      ) : (
        <>
          <div className="toolbar">
            <select
              value={`${f.track}\u0000${f.layout}`}
              onChange={(e) => {
                const [track = "", layout = ""] = e.target.value.split("\u0000");
                lb.setFilter({ ...f, track, layout, car: "" });
              }}
            >
              {lb.combos.map((c) => (
                <option key={`${c.track}\u0000${c.layout}`} value={`${c.track}\u0000${c.layout}`}>
                  {lb.trackNames[`${c.track}\u0000${c.layout}`] ?? comboLabel(c.track, c.layout)} ({c.laps} laps)
                </option>
              ))}
            </select>
            <select value={f.car} onChange={(e) => lb.setFilter({ ...f, car: e.target.value })}>
              <option value="">All cars</option>
              {(combo?.cars ?? []).map((c) => (
                <option key={c} value={c}>
                  {lb.carNames[c] ?? c}
                </option>
              ))}
            </select>
            <div className="seg">
              {(Object.keys(PERIODS) as Period[]).map((p) => (
                <Button key={p} variant={f.period === p ? "default" : "outline"} onClick={() => lb.setFilter({ ...f, period: p })}>
                  {PERIODS[p]}
                </Button>
              ))}
            </div>
          </div>
          {lb.error && <div className="msg err">{lb.error}</div>}
          {lb.rows && lb.rows.length === 0 && <p className="muted">No valid laps for this selection.</p>}
          {lb.rows && lb.rows.length > 0 && (
            <div className="table-wrap">
              <table className="results-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Driver</th>
                    <th className="hide-sm">Car</th>
                    <th className="num">Best lap</th>
                    <th className="num">Gap</th>
                    <th className="num hide-sm">Laps</th>
                    <th className="hide-sm">Set</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {lb.rows.map((r) => (
                    <tr key={r.driver} className={r.hidden ? "is-hidden" : ""}>
                      <td className="pos">{r.pos}</td>
                      <td className="driver">
                        {r.name}
                        <span className="sub">{r.carName}</span>
                      </td>
                      <td className="car hide-sm">{r.carName}</td>
                      <td className="num mono">{formatLap(r.lapMs)}</td>
                      <td className="num mono muted">{formatGap(r.gapMs)}</td>
                      <td className="num hide-sm">{r.validLaps}</td>
                      <td className="muted hide-sm">{formatDate(r.at)}</td>
                      <td className="actions">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title={r.hidden ? "Hidden on the public page. Click to show" : "Hide on the public page"}
                          onClick={() => void toggleHidden(r.driver, r.name, !r.hidden)}
                        >
                          {r.hidden ? <EyeOffIcon /> : <EyeIcon />}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
