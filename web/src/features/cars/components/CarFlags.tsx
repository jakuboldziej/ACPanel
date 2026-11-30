import type { CarInfo } from "../api";

function cspTitle(csp: NonNullable<CarInfo["csp"]>): string {
  return [
    "Needs Custom Shaders Patch.",
    csp.physics && `Extended physics (${csp.physics}): without CSP the car does not load.`,
    csp.minVersion && `Minimum CSP version from the mod description: ${csp.minVersion}.`,
    "Set MinimumCSPVersion in extra config so players without it cannot join.",
  ]
    .filter(Boolean)
    .join(" ");
}

export function CarFlags({ car, nameOf }: { car: CarInfo; nameOf: (id: string) => string }) {
  const flags = [
    car.csp?.required && (
      <span key="csp" className="tag warn" title={cspTitle(car.csp)}>
        CSP{car.csp.minVersion ? ` ${car.csp.minVersion}+` : ""}
      </span>
    ),
    car.csp && !car.csp.required && car.csp.extras && (
      <span key="ext" className="tag" title="Has CSP extras (lights, displays, animations). Works without CSP.">
        CSP extras
      </span>
    ),
    car.duplicates.length > 0 && (
      <span key="dup" className="tag warn" title={`Same name as: ${car.duplicates.map((id) => `${nameOf(id)} (${id})`).join(", ")}`}>
        duplicate
      </span>
    ),
    car.inBothFolders && (
      <span key="both" className="tag warn" title="This folder exists in both cars and cars_off. The disabled copy is hidden and wastes disk space.">
        also in cars_off
      </span>
    ),
    car.missingDataAcd && (
      <span
        key="acd"
        className="tag warn"
        title="Only an unpacked data/ folder, no data.acd: the server cannot verify the car physics, so players could use modified physics"
      >
        no data.acd
      </span>
    ),
  ].filter(Boolean);
  return flags.length ? <span className="car-flags">{flags}</span> : null;
}
