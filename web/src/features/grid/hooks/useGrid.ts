import { useCallback, useEffect, useMemo, useState } from "react";
import { gridApi, type GridSettings, type GridState } from "../api";

export function useGrid() {
  const [state, setState] = useState<GridState | null>(null);
  const [draft, setDraft] = useState<GridSettings | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const s = await gridApi.get();
      setState(s);
      setDraft(s.settings);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty = useMemo(() => !!state && !!draft && JSON.stringify(state.settings) !== JSON.stringify(draft), [state, draft]);

  return { state, draft, setDraft, dirty, error, setError, reload: load };
}
