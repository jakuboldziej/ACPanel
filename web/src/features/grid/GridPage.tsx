import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useServer } from "@/features/server/ServerContext";
import { gridApi } from "./api";
import { BopCard } from "./components/BopCard";
import { ReservationsCard } from "./components/ReservationsCard";
import { useGrid } from "./hooks/useGrid";
import "./grid.css";

export function GridPage() {
  const server = useServer();
  const grid = useGrid();
  const [busy, setBusy] = useState(false);
  const { state, draft } = grid;

  async function save() {
    if (!draft) return;
    setBusy(true);
    grid.setError(null);
    try {
      const res = await gridApi.save(draft);
      toast.success("Entry list saved. Restart the server to apply.", { description: `Backup: ${res.backup}` });
      await grid.reload();
      void server.refresh();
    } catch (e) {
      grid.setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!state || !draft) return <p className="muted">{grid.error ?? "Loading…"}</p>;
  if (state.cars.length === 0) return <p className="muted">No cars in entry_list.ini yet. Enable cars on the Cars tab first.</p>;

  return (
    <div className="grid-page">
      <div className="grid-save card">
        <span className="muted">
          {grid.dirty ? "Unsaved changes. Saving rewrites entry_list.ini (with a backup)." : "Settings match the entry list. Changing cars or track keeps them."}
        </span>
        <div className="grid-save-actions">
          {grid.dirty && (
            <Button variant="outline" onClick={() => grid.setDraft(state.settings)} disabled={busy}>
              Undo
            </Button>
          )}
          <Button onClick={() => void save()} disabled={!grid.dirty || busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
      {grid.error && <div className="msg err">{grid.error}</div>}
      {state.warnings.map((w) => (
        <div key={w} className="msg warn">
          {w}
        </div>
      ))}
      <ReservationsCard cars={state.cars} drivers={state.drivers} draft={draft} onChange={grid.setDraft} />
      <BopCard cars={state.cars} draft={draft} onChange={grid.setDraft} />
    </div>
  );
}
