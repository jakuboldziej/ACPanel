import type { GridCar, GridSettings, KnownDriver } from "../api";
import { AddReservation } from "./AddReservation";
import { ReservationRow } from "./ReservationRow";

interface Props {
  cars: GridCar[];
  drivers: KnownDriver[];
  draft: GridSettings;
  onChange: (next: GridSettings) => void;
}

export function ReservationsCard({ cars, drivers, draft, onChange }: Props) {
  const list = draft.reservations;
  const taken = new Set(list.map((r) => r.guid));
  const used = new Map<string, number>();
  for (const r of list) used.set(r.model, (used.get(r.model) ?? 0) + 1);
  const full = cars.filter((c) => (used.get(c.id) ?? 0) > c.slots);

  return (
    <section className="card grid-card">
      <div className="section-head">
        <h3>Reserved slots</h3>
        <span className="muted">Only this Steam account can take the slot</span>
      </div>
      {list.length === 0 && <p className="muted">No reservations. Every slot is open to anyone.</p>}
      {list.length > 0 && (
        <ul className="reservations">
          {list.map((r, i) => (
            <ReservationRow
              key={r.guid}
              r={r}
              cars={cars}
              onChange={(next) => onChange({ ...draft, reservations: list.map((x, j) => (j === i ? next : x)) })}
              onRemove={() => onChange({ ...draft, reservations: list.filter((_, j) => j !== i) })}
            />
          ))}
        </ul>
      )}
      {full.map((c) => (
        <div key={c.id} className="msg err">
          {c.name} has {c.slots} slots but {used.get(c.id)} reservations.
        </div>
      ))}
      <AddReservation cars={cars} drivers={drivers} taken={taken} onAdd={(r) => onChange({ ...draft, reservations: [...list, r] })} />
      <p className="muted hint">
        Name and team show in the entry list and results. "Player's choice" lets the driver pick a skin in Content Manager.
      </p>
    </section>
  );
}
