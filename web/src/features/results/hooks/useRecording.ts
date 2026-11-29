import { useCallback, useEffect, useState } from "react";
import { resultsApi, type RecordingStatus } from "../api";

export function useRecording() {
  const [status, setStatus] = useState<RecordingStatus | null>(null);

  const load = useCallback(async () => {
    try {
      setStatus(await resultsApi.recording());
    } catch {
      setStatus(null);
    }
  }, []);

  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), 15_000);
    return () => clearInterval(id);
  }, [load]);

  return { status, reload: load };
}
