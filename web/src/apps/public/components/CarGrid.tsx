import { useCallback } from "react";
import { carImageUrl, publicApi, type PublicCar } from "../api";
import { usePolling } from "../hooks/usePolling";

function specLine(c: PublicCar): string {
  const s = c.specs;
  return [s?.bhp, s?.weight, s?.pwratio].filter(Boolean).join(" · ");
}

export function CarGrid({ online }: { online: Map<string, number> }) {
  const load = useCallback(() => publicApi.cars(), []);
  const { data: cars, error } = usePolling(load, 5 * 60_000);

  return (
    <section className="card pub-section">
      <div className="pub-section-head">
        <h2>Cars</h2>
        {cars && <span className="muted">{cars.length} cars</span>}
      </div>
      {error && !cars && <p className="muted">Car list is unavailable.</p>}
      <ul className="pub-cars">
        {cars?.map((c) => {
          const driving = online.get(c.id) ?? 0;
          return (
            <li key={c.id}>
              <div className="pub-car-img">
                {c.hasImage ? <img src={carImageUrl(c.id)} alt={c.name} loading="lazy" /> : <span>{c.brand ?? c.name}</span>}
              </div>
              <div className="pub-car-body">
                <span className="name">{c.name}</span>
                {specLine(c) && <span className="muted">{specLine(c)}</span>}
                <span className="muted small">
                  {[`${c.slots} ${c.slots === 1 ? "slot" : "slots"}`, driving ? `${driving} driving` : null, c.skins ? `${c.skins} skins` : null]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {c.downloadUrl && (
                  <a className="pub-download" href={c.downloadUrl}>
                    Download
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
