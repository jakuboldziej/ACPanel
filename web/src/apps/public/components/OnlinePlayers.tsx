import type { PublicStatus } from "../api";

export function OnlinePlayers({ players }: { players: PublicStatus["players"] }) {
  return (
    <section className="card pub-section">
      <div className="pub-section-head">
        <h2>Online now</h2>
        <span className="muted">
          {players.count} / {players.max}
        </span>
      </div>
      {players.list.length === 0 ? (
        <p className="muted">Nobody is driving right now.</p>
      ) : (
        <ul className="pub-players">
          {players.list.map((p, i) => (
            <li key={`${p.name}-${i}`}>
              <span className="name">{p.name}</span>
              <span className="muted">{p.carName}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
