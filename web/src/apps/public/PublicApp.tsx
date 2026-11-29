import { Suspense, lazy, useCallback, useEffect, useMemo } from "react";
import { publicApi } from "./api";
import { Hero, TrackCard } from "./components/Hero";
import { OnlinePlayers } from "./components/OnlinePlayers";
import { usePolling } from "./hooks/usePolling";

const Leaderboard = lazy(() => import("./components/Leaderboard").then((m) => ({ default: m.Leaderboard })));
const CarGrid = lazy(() => import("./components/CarGrid").then((m) => ({ default: m.CarGrid })));

export function PublicApp() {
  const load = useCallback(() => publicApi.status(), []);
  const { data: status, error } = usePolling(load, 10_000);

  useEffect(() => {
    if (status?.name) document.title = status.name;
  }, [status?.name]);

  const online = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of status?.players.list ?? []) m.set(p.car, (m.get(p.car) ?? 0) + 1);
    return m;
  }, [status?.players.list]);

  const track = status?.track;
  const current = useMemo(() => (track ? { track: track.id, layout: track.layout } : null), [track?.id, track?.layout]);

  if (!status) return <div className="pub">{error ? <p className="muted">Server status is unavailable.</p> : null}</div>;

  return (
    <div className="pub">
      <Hero status={status} />
      <div className="pub-grid">
        <TrackCard status={status} />
        {status.online && <OnlinePlayers players={status.players} />}
      </div>
      <Suspense fallback={null}>
        <Leaderboard current={current} />
        <CarGrid online={online} />
      </Suspense>
    </div>
  );
}
