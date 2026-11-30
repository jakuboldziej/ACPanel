import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { GridCar, KnownDriver, Reservation } from "../api";

interface Props {
  cars: GridCar[];
  drivers: KnownDriver[];
  taken: Set<string>;
  onAdd: (r: Reservation) => void;
}

const STEAM_ID = /^7656\d{13}$/;

export function AddReservation({ cars, drivers, taken, onAdd }: Props) {
  const [value, setValue] = useState("");
  const [model, setModel] = useState("");
  const match = drivers.find((d) => d.guid === value.trim() || d.name.toLowerCase() === value.trim().toLowerCase());
  const guid = match?.guid ?? value.trim();
  const valid = STEAM_ID.test(guid);
  const duplicate = valid && taken.has(guid);
  const carId = model || cars[0]?.id || "";

  function add() {
    if (!valid || duplicate || !carId) return;
    onAdd({ guid, name: match?.name ?? "", team: "", model: carId, skin: "" });
    setValue("");
  }

  return (
    <div className="add-reservation">
      <Input
        list="known-drivers"
        aria-label="Driver or Steam ID"
        placeholder="Driver name or Steam ID (7656…)"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && add()}
      />
      <datalist id="known-drivers">
        {drivers
          .filter((d) => !taken.has(d.guid))
          .map((d) => (
            <option key={d.guid} value={d.name}>
              {`${d.online ? "online · " : ""}${d.guid}`}
            </option>
          ))}
      </datalist>
      <select aria-label="Car for the new reservation" value={carId} onChange={(e) => setModel(e.target.value)}>
        {cars.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <Button onClick={add} disabled={!valid || duplicate || !carId}>
        Reserve slot
      </Button>
      {value.trim() && !valid && <span className="muted hint">Pick a known driver or paste a 17-digit Steam ID.</span>}
      {duplicate && <span className="muted hint">This driver already has a slot.</span>}
    </div>
  );
}
