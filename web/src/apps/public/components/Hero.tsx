import { trackImageUrl, type PublicStatus } from "../api";
import { SESSION_LABEL, formatKm, formatTimeLeft } from "../lib";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="pub-fact">
      <div className="label">{label}</div>
      <div className="value">{children}</div>
    </div>
  );
}

export function Hero({ status }: { status: PublicStatus }) {
  const { track, session, players } = status;
  const timeLeft = formatTimeLeft(session?.timeLeftSeconds ?? null);

  return (
    <header className="pub-hero card">
      {track?.hasPreview && (
        <div className="pub-banner">
          <img src={trackImageUrl("preview")} alt={track.name} />
        </div>
      )}
      <div className="pub-hero-body">
        <div className="pub-title">
          <span className={`dot ${status.online ? "on" : "off"}`} title={status.online ? "Online" : "Offline"} />
          <h1>{status.name ?? "Assetto Corsa Server"}</h1>
        </div>
        {(status.description || status.location) && (
          <p className="muted">{[status.description, status.location].filter(Boolean).join(" · ")}</p>
        )}
        <div className="pub-facts">
          <Fact label="Status">{status.online ? "Online" : "Offline"}</Fact>
          {status.online && (
            <Fact label="Drivers">
              {players.count} / {players.max}
            </Fact>
          )}
          {session && (
            <Fact label="Session">
              {SESSION_LABEL[session.type]}
              {timeLeft && <span className="muted"> · {timeLeft}</span>}
            </Fact>
          )}
          {session?.raceLaps ? <Fact label="Race">{session.raceLaps} laps</Fact> : null}
        </div>
        {status.joinUrl && (
          <div className="pub-join">
            <a className="button primary" href={status.joinUrl} target="_blank" rel="noreferrer">
              Join with Content Manager
            </a>
            {status.passwordProtected && <span className="muted">Password protected, ask an admin for the password.</span>}
          </div>
        )}
        {!status.online && <p className="muted">The server is offline right now. Check back later.</p>}
      </div>
    </header>
  );
}

export function TrackCard({ status }: { status: PublicStatus }) {
  const { track, conditions, weather, assists } = status;
  if (!track) return null;
  const place = [track.city, track.country].filter(Boolean).join(", ");
  return (
    <section className="card pub-section pub-track">
      {track.hasOutline && <img className="pub-outline" src={trackImageUrl("outline")} alt="" />}
      <div className="pub-track-info">
        <h2>{track.name}</h2>
        <p className="muted">{[place, formatKm(track.lengthMeters)].filter(Boolean).join(" · ")}</p>
        <div className="pub-facts">
          {weather && (
            <Fact label="Air / road">
              {weather.ambient}°C / {weather.road}°C
            </Fact>
          )}
          {conditions?.timeOfDay && <Fact label="Time of day">{conditions.timeOfDay}</Fact>}
          {conditions?.grip !== null && conditions?.grip !== undefined && <Fact label="Grip">{conditions.grip}%</Fact>}
          {conditions?.windKmh ? <Fact label="Wind">{conditions.windKmh} km/h</Fact> : null}
        </div>
        {assists.length > 0 && (
          <ul className="pub-chips">
            {assists.map((a) => (
              <li key={a.label}>
                <span className="muted">{a.label}</span> {a.value}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
