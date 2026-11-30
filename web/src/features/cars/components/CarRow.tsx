import { Button } from "@/components/ui/button";
import { Thumb } from "@/components/Thumb";
import { formatBytes } from "@/lib/format";
import type { CarInfo } from "../api";
import type { ReactNode } from "react";
import { CarFlags } from "./CarFlags";

interface Props {
  car: CarInfo;
  selected: boolean;
  deleteMode: boolean;
  slots: number | undefined;
  nameOf: (id: string) => string;
  deleteDisabledReason: string | null;
  onToggle: () => void;
  onDelete: () => void;
  onDeleteCopy: () => void;
  actions?: ReactNode;
}

function details(car: CarInfo): string {
  if (car.empty) return `${car.id} · empty folder`;
  const skins = car.skins > 0 ? `${car.skins} skin${car.skins === 1 ? "" : "s"}` : null;
  return [car.duplicates.length > 0 && car.name !== car.id ? car.id : null, car.brand, car.carClass, car.specs?.bhp, car.specs?.weight, skins, formatBytes(car.sizeBytes)].filter(Boolean).join(" · ");
}

export function CarRow({ car, selected, deleteMode, slots, nameOf, deleteDisabledReason, onToggle, onDelete, onDeleteCopy, actions }: Props) {
  const changed = !deleteMode && selected !== car.enabled;
  const cls = [
    deleteMode ? selected && "to-delete" : selected && "on",
    changed && "changed",
    car.empty && "empty",
    deleteMode && car.enabled && "locked",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <li className={cls}>
      <label>
        <input
          type="checkbox"
          checked={selected}
          disabled={deleteMode ? car.enabled : car.empty}
          title={deleteMode && car.enabled ? "Enabled cars cannot be deleted" : undefined}
          onChange={onToggle}
        />
        <Thumb src={car.image ? `/admin/api/cars/${encodeURIComponent(car.id)}/image` : null} kind={car.image} />
        <span className="car-text">
          <span className="name" title={car.id}>
            {car.name}
          </span>
          <span className="id">{details(car)}</span>
          <CarFlags car={car} nameOf={nameOf} />
        </span>
        {!deleteMode && selected && slots !== undefined && <span className="tag slots">{slots} slots</span>}
      </label>
      {!deleteMode && !car.empty && actions}
      {!deleteMode && car.enabled && car.inBothFolders && (
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-destructive"
          title={deleteDisabledReason ?? "Delete the hidden copy in cars_off"}
          disabled={deleteDisabledReason !== null}
          onClick={onDeleteCopy}
        >
          Delete copy
        </Button>
      )}
      {!deleteMode && !car.enabled && (
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-destructive"
          title={deleteDisabledReason ?? (car.empty ? "Remove empty folder" : "Delete from disk")}
          disabled={deleteDisabledReason !== null}
          onClick={onDelete}
        >
          Delete
        </Button>
      )}
    </li>
  );
}
