import { call } from "@/lib/http";

export interface Bop {
  ballast: number;
  restrictor: number;
}

export interface Reservation {
  guid: string;
  name: string;
  team: string;
  model: string;
  skin: string;
}

export interface GridSettings {
  bop: Record<string, Bop>;
  reservations: Reservation[];
}

export interface GridCar {
  id: string;
  name: string;
  slots: number;
  skins: { id: string; name: string }[];
}

export interface KnownDriver {
  guid: string;
  name: string;
  lastSeen: string | null;
  online: boolean;
}

export interface GridState {
  cars: GridCar[];
  settings: GridSettings;
  drivers: KnownDriver[];
  warnings: string[];
}

export const gridApi = {
  get: () => call<GridState>("/admin/api/grid"),
  save: (settings: GridSettings) =>
    call<{ backup: string; restartNeeded: boolean }>("/admin/api/grid", { method: "PUT", body: JSON.stringify(settings) }),
};
