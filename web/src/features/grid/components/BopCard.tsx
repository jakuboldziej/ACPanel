import { Input } from "@/components/ui/input";
import type { Bop, GridCar, GridSettings } from "../api";

interface Props {
  cars: GridCar[];
  draft: GridSettings;
  onChange: (next: GridSettings) => void;
}

const clamp = (v: string, max: number) => Math.min(max, Math.max(0, Number.parseInt(v, 10) || 0));

export function BopCard({ cars, draft, onChange }: Props) {
  function set(model: string, patch: Partial<Bop>) {
    const current = draft.bop[model] ?? { ballast: 0, restrictor: 0 };
    const next = { ...current, ...patch };
    const bop = { ...draft.bop };
    if (next.ballast === 0 && next.restrictor === 0) delete bop[model];
    else bop[model] = next;
    onChange({ ...draft, bop });
  }

  return (
    <section className="card grid-card">
      <div className="section-head">
        <h3>Balance of performance</h3>
        <span className="muted">Extra weight and less power per car model</span>
      </div>
      <div className="table-wrap">
        <table className="grid-table">
          <thead>
            <tr>
              <th>Car</th>
              <th className="num">Slots</th>
              <th className="num">Ballast (kg)</th>
              <th className="num">Restrictor (%)</th>
            </tr>
          </thead>
          <tbody>
            {cars.map((c) => {
              const bop = draft.bop[c.id] ?? { ballast: 0, restrictor: 0 };
              return (
                <tr key={c.id} className={bop.ballast || bop.restrictor ? "has-bop" : ""}>
                  <td>
                    <span className="name">{c.name}</span>
                    {c.name !== c.id && <span className="sub">{c.id}</span>}
                  </td>
                  <td className="num">{c.slots}</td>
                  <td className="num">
                    <Input
                      type="number"
                      min={0}
                      max={500}
                      step={5}
                      aria-label={`Ballast for ${c.name}`}
                      value={bop.ballast}
                      onChange={(e) => set(c.id, { ballast: clamp(e.target.value, 500) })}
                    />
                  </td>
                  <td className="num">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      aria-label={`Restrictor for ${c.name}`}
                      value={bop.restrictor}
                      onChange={(e) => set(c.id, { restrictor: clamp(e.target.value, 100) })}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="muted hint">Restrictor cuts engine power, mostly at high revs. 0 means no change.</p>
    </section>
  );
}
