import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { GridCar, Reservation } from "../api";

interface Props {
  r: Reservation;
  cars: GridCar[];
  onChange: (next: Reservation) => void;
  onRemove: () => void;
}

export function ReservationRow({ r, cars, onChange, onRemove }: Props) {
  const car = cars.find((c) => c.id === r.model);
  return (
    <li className="reservation">
      <div className="who">
        <Input aria-label="Driver name" placeholder="Driver name" value={r.name} maxLength={60} onChange={(e) => onChange({ ...r, name: e.target.value })} />
        <span className="muted mono">{r.guid}</span>
      </div>
      <Input aria-label="Team" placeholder="Team (optional)" value={r.team} maxLength={60} onChange={(e) => onChange({ ...r, team: e.target.value })} />
      <select aria-label="Car" value={r.model} onChange={(e) => onChange({ ...r, model: e.target.value, skin: "" })}>
        {!car && <option value={r.model}>{r.model} (not on server)</option>}
        {cars.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <select aria-label="Skin" value={r.skin} onChange={(e) => onChange({ ...r, skin: e.target.value })}>
        <option value="">Player's choice</option>
        {r.skin && !car?.skins.some((s) => s.id === r.skin) && <option value={r.skin}>{r.skin}</option>}
        {car?.skins.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      <Button size="icon" variant="ghost" aria-label={`Remove reservation for ${r.name || r.guid}`} onClick={onRemove}>
        <X />
      </Button>
    </li>
  );
}
