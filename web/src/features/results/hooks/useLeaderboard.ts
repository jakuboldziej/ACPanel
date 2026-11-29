import { useCallback, useEffect, useState } from "react";
import { resultsApi, type Combo, type LeaderboardFilter, type LeaderboardRow } from "../api";

export function useLeaderboard(current: { track: string; layout: string } | null, refreshKey: number) {
  const [combos, setCombos] = useState<Combo[]>([]);
  const [carNames, setCarNames] = useState<Record<string, string>>({});
  const [trackNames, setTrackNames] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<LeaderboardFilter | null>(null);
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void resultsApi
      .combos()
      .then((r) => {
        setCombos(r.combos);
        setCarNames(r.carNames);
        setTrackNames(r.trackNames);
        setFilter((f) => {
          if (f) return f;
          const pick = current ?? r.combos[0];
          return pick ? { track: pick.track, layout: pick.layout, car: "", period: "all" } : null;
        });
      })
      .catch((e: Error) => setError(e.message));
  }, [current?.track, current?.layout, refreshKey]);

  const load = useCallback(async () => {
    if (!filter) return;
    try {
      setRows(await resultsApi.leaderboard(filter));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const options =
    current && !combos.some((c) => c.track === current.track && c.layout === current.layout)
      ? [{ ...current, laps: 0, lastAt: "", cars: [] }, ...combos]
      : combos;

  return { combos: options, carNames, trackNames, filter, setFilter, rows, error, reload: load };
}
