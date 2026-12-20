import { useEffect, useState } from "react";
import { getNetwork, getTeam } from "./api";
import Layout from "./Layout";
import LineBadge from "./LineBadge";
import NetworkMap from "./NetworkMap";
import StopImage from "./StopImage";
import { transferStops } from "./lineRoutes";
import { typeLabel } from "./lineStyle";
import { lineHref } from "./networkSchema";
import { normalize } from "./search";

const FEATURES = [
  { key: "wheelchair_accessible", label: "bezbariérových" },
  { key: "has_shelter", label: "s přístřeškem" },
  { key: "has_wifi", label: "s Wi-Fi" },
  { key: "has_ticket_machine", label: "s automatem na jízdenky" },
];

export default function App() {
  const [team, setTeam] = useState(null);
  const [teamError, setTeamError] = useState("");
  const [status, setStatus] = useState("Čekám na spuštění serveru a databáze…");
  const [network, setNetwork] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [pinnedId, setPinnedId] = useState(null);

  useEffect(() => {
    let disposed = false;
    let checking = false;
    let teamLoaded = false;

    async function checkStatus() {
      if (checking) {
        return;
      }

      checking = true;
      try {
        const response = await fetch("/api/v1/health");
        const data = await response.json();
        if (disposed) {
          return;
        }

        if (!response.ok) {
          setStatus(
            data.status === "loading"
              ? "Databáze se načítá…"
              : "Server není dostupný",
          );
          return;
        }

        setStatus("OK");
        if (!teamLoaded) {
          // the network sections are a nice-to-have: on failure the page just leaves them out
          getNetwork()
            .then((data) => !disposed && setNetwork(data))
            .catch(() => {});
          try {
            const loadedTeam = await getTeam();
            if (!disposed) {
              setTeam(loadedTeam);
              setTeamError("");
              teamLoaded = true;
            }
          } catch (error) {
            if (!disposed) {
              setTeamError(error.message);
            }
          }
        }
      } catch {
        if (!disposed) {
          setStatus("Čekám na spuštění serveru a databáze…");
        }
      } finally {
        checking = false;
      }
    }

    checkStatus();
    const intervalId = window.setInterval(checkStatus, 3000);
    return () => {
      disposed = true;
      window.clearInterval(intervalId);
    };
  }, []);

  const sections = [
    { href: "/stops", title: "Zastávky", text: "Fotky, vybavení a linky, které na zastávce staví.", count: network?.stops.length },
    { href: "/linky", title: "Linky", text: "Trasy linek po kampusu zastávku po zastávce.", count: network?.lines.length },
    { href: "/mapa", title: "Mapa", text: "Celý kampus s ulicemi, budovami a zastávkami." },
  ];

  const lines = network?.lines ?? [];
  const stops = network?.stops ?? [];
  const transfers = transferStops(network, 3);

  // An exact stop name goes straight to its detail; anything else falls through to the /stops search.
  function openExactStop(event) {
    const query = normalize(new FormData(event.currentTarget).get("q") ?? "").trim();
    const stop = query && stops.find((s) => normalize(s.name) === query);
    if (stop) {
      event.preventDefault();
      window.location.assign(`/stops/${stop.id}`);
    }
  }

  return (
    <Layout>
    <div className="landing-page">
      <section className="landing-hero">
        <p className="eyebrow">Doprava v kampusu</p>
        <h1>Think different Academy</h1>
        <p className="landing-lead">Zastávky, linky a mapa kampusu na jednom místě.</p>
        <form className="landing-search" action="/stops" role="search" onSubmit={openExactStop}>
          <label htmlFor="landing-q" className="sr-only">Hledat zastávku</label>
          <input id="landing-q" name="q" type="search" placeholder="Hledat zastávku…" list="landing-stops" autoComplete="off" />
          <datalist id="landing-stops">
            {stops.map((stop) => <option key={stop.id} value={stop.name} />)}
          </datalist>
          <button type="submit">Hledat</button>
        </form>
        {transfers.length > 0 && (
          <p className="landing-quick">
            <span>Přestupní uzly:</span>
            {transfers.map((stop) => <a key={stop.id} href={`/stops/${stop.id}`}>{stop.name}</a>)}
          </p>
        )}
        <p className={`landing-status ${status === "OK" ? "landing-status--ok" : ""}`} role="status">
          Status: {status}
        </p>
      </section>

      <nav className="landing-cards" aria-label="Rozcestník">
        {sections.map((section) => (
          <a key={section.href} href={section.href} className="landing-card">
            <span className="landing-card__head">
              <strong>{section.title}</strong>
              {section.count != null && <span className="landing-card__count">{section.count}</span>}
            </span>
            <span>{section.text}</span>
            <span className="landing-card__arrow" aria-hidden="true">→</span>
          </a>
        ))}
      </nav>

      {stops.length > 0 && (
        <section className="landing-stats" aria-label="Vybavení zastávek">
          {FEATURES.map(({ key, label }) => {
            const count = stops.filter((stop) => stop[key]).length;
            return (
              <div key={key} className="landing-stat">
                <strong>{count}<small> z {stops.length}</small></strong>
                <span>zastávek {label}</span>
                <span className="landing-stat__bar" style={{ "--p": count / stops.length }} aria-hidden="true" />
              </div>
            );
          })}
        </section>
      )}

      {lines.length > 0 && (
        <section className="landing-section" aria-labelledby="landing-lines">
          <div className="landing-section__head">
            <h2 id="landing-lines">Linky v provozu</h2>
            <a href="/linky">Všechny linky →</a>
          </div>
          <ul className="landing-lines">
            {lines.map((line) => (
              <li key={line.id}>
                <a href={lineHref(line)} className="landing-line" style={{ "--line-color": line.color }}
                  onMouseEnter={() => setHoveredId(line.id)} onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(line.id)} onBlur={() => setHoveredId(null)}>
                  <LineBadge line={line} />
                  <span>
                    <strong>{line.name}</strong>
                    <small>{typeLabel(line.type)}</small>
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <div className="landing-network">
            <NetworkMap lineDetails={lines} stops={network.stops} activeId={hoveredId ?? pinnedId}
              pinnedId={pinnedId} onHover={setHoveredId} onPin={setPinnedId} />
          </div>
        </section>
      )}

      {transfers.length > 0 && (
        <section className="landing-section" aria-labelledby="landing-transfers">
          <div className="landing-section__head">
            <h2 id="landing-transfers">Kde přestoupit</h2>
            <a href="/stops">Všechny zastávky →</a>
          </div>
          <ul className="landing-transfers">
            {transfers.map((stop) => (
              <li key={stop.id}>
                <a href={`/stops/${stop.id}`} className="landing-transfer">
                  <StopImage stop={stop} />
                  <span className="landing-transfer__body">
                    <strong>{stop.name}</strong>
                    <span className="landing-transfer__lines" aria-label={`Linky ${stop.lines.map((l) => l.number).join(", ")}`}>
                      {stop.lines.map((line) => <LineBadge key={line.id} line={line} />)}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="team-signature">
        {team ? (
          <>
            <strong>{team.name}</strong>
            <span>Členové: {team.members.map((member) => member.name).join(", ")}</span>
          </>
        ) : teamError ? (
          <span role="alert">{teamError}</span>
        ) : (
          <span>Načítání týmu…</span>
        )}
      </footer>
    </div>
    </Layout>
  );
}
