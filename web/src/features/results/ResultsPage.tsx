import { useEffect, useRef, useState } from "react";
import { LeaderboardCard } from "./components/LeaderboardCard";
import { RecordingSetup } from "./components/RecordingSetup";
import { SessionList } from "./components/SessionList";
import { useRecording } from "./hooks/useRecording";
import "./results.css";

export function ResultsPage() {
  const recording = useRecording();
  const [refreshKey, setRefreshKey] = useState(0);
  const seen = useRef<number | null>(null);
  const laps = recording.status?.lapsRecorded ?? null;

  useEffect(() => {
    if (laps === null) return;
    if (seen.current !== null && laps !== seen.current) setRefreshKey((k) => k + 1);
    seen.current = laps;
  }, [laps]);

  const s = recording.status?.session;
  const current = s ? { track: s.track, layout: s.layout } : null;

  return (
    <div className="results">
      <RecordingSetup status={recording.status} onChanged={() => void recording.reload()} />
      <LeaderboardCard current={current} refreshKey={refreshKey} />
      <SessionList refreshKey={refreshKey} />
    </div>
  );
}
