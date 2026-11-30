import { useEffect, useState } from "react";
import { PERIOD_LABEL, comboLabel, formatGap, formatLap, type Period } from "@/lib/laps";
import { publicApi, type Combo, type PublicLapRow } from "../api";
import { shortDate } from "../lib";

interface Filter {
  track: string;
  layout: string;
  car: string;
  period: Period;
}

export function Leaderboard({ current }: { current: { track: string; layout: string } | null }) {
  const [combos, setCombos] = useState<Combo[] | null>(null);
  const [carNames, setCarNames] = useState<Record<string, string>>({});
  const [trackNames, setTrackNames] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<Filter | null>(null);
  const [rows, setRows] = useState<PublicLapRow[] | null>(null);

  useEffect(() => {
    publicApi.combos().then(
      (r) => {
        setCombos(r.combos);
        setCarNames(r.carNames);
        setTrackNames(r.trackNames);
        const pick = r.combos.find((c) => c.track === current?.track && c.layout === current?.layout) ?? r.combos[0];
        setFilter((f) => f ?? (pick ? { track: pick.track, layout: pick.layout, car: "", period: "all" } : null));
      },
      () => setCombos([]),
    );
  }, [current?.track, current?.layout]);

  useEffect(() => {
    if (!filter) return;
    publicApi.leaderboard(filter).then(setRows, () => setRows([]));
  }, [filter]);

  const combo = combos?.find((c) => c.track === filter?.track && c.layout === filter?.layout);
  const nameOf = (track: string, layout: string) => trackNames[`${track}\u0000${layout}`] ?? comboLabel(track, layout);
  const currentMissing = !!current && !!combos?.length && !combos.some((c) => c.track === current.track && c.layout === current.layout);

  return (
    <section className="card pub-section">
      <div className="pub-section-head">
        <h2>Lap records</h2>
        <span className="muted">Best clean lap per driver</span>
      </div>
      {combos && combos.length === 0 && <p className="muted">No laps recorded yet. Be the first!</p>}
      {filter && combos && (
        <>
          {currentMissing && <p className="muted pub-note">No laps on the current track yet. Showing records from other tracks.</p>}
          <div className="pub-filters">
            {combos.length === 1 && <span className="pub-track-label">{nameOf(filter.track, filter.layout)}</span>}
            {combos.length > 1 && (
              <select
                aria-label="Track"
                value={`${filter.track}\u0000${filter.layout}`}
                onChange={(e) => {
                  const [track = "", layout = ""] = e.target.value.split("\u0000");
                  setFilter({ ...filter, track, layout, car: "" });
                }}
              >
                {combos.map((c) => (
                  <option key={`${c.track}\u0000${c.layout}`} value={`${c.track}\u0000${c.layout}`}>
                    {nameOf(c.track, c.layout)}
                  </option>
                ))}
              </select>
            )}
            {combo && combo.cars.length > 1 && (
              <select aria-label="Car" value={filter.car} onChange={(e) => setFilter({ ...filter, car: e.target.value })}>
                <option value="">All cars</option>
                {combo.cars.map((c) => (
                  <option key={c} value={c}>
                    {carNames[c] ?? c}
                  </option>
                ))}
              </select>
            )}
            <div className="pub-seg" role="group" aria-label="Period">
              {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => (
                <button key={p} type="button" className={filter.period === p ? "active" : ""} onClick={() => setFilter({ ...filter, period: p })}>
                  {PERIOD_LABEL[p]}
                </button>
              ))}
            </div>
          </div>
          {rows && rows.length === 0 && <p className="muted">No clean laps in this period.</p>}
          {rows && rows.length > 0 && (
            <table className="pub-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Driver</th>
                  <th className="num">Lap</th>
                  <th className="num">Gap</th>
                  <th className="hide-sm">Date</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={`${r.pos}-${r.name}`} className={r.pos <= 3 ? `p${r.pos}` : ""}>
                    <td className="pos">{r.pos}</td>
                    <td>
                      <span className="name">{r.name}</span>
                      <span className="sub">{r.carName}</span>
                    </td>
                    <td className="num mono">{formatLap(r.lapMs)}</td>
                    <td className="num mono muted">{formatGap(r.gapMs)}</td>
                    <td className="muted hide-sm">{shortDate(r.at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  );
}
