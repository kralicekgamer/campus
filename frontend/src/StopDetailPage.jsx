import { Board } from "./Timetable";
import { useEffect, useState } from "react";
import { getStop, getStopLines } from "./api";
import Layout from "./Layout";
import LineBadge from "./LineBadge";
import StopImage from "./StopImage";

const FEATURES = [
  ["wheelchair_accessible", "Bezbariérový přístup"],
  ["has_shelter", "Přístřešek"],
  ["has_ticket_machine", "Automat na jízdenky"],
  ["has_wifi", "Wi-Fi"],
  ["is_on_request", "Zastávka na znamení"],
];

// Warning-style items: shown with a warning triangle and red instead of a green check.
const WARNINGS = new Set(["is_on_request"]);

// Return to the list with the search the user came from (/stops?q=…), if any.
function backHref() {
  try {
    const ref = new URL(document.referrer);
    if (ref.origin === window.location.origin && ref.pathname === "/stops") return `/stops${ref.search}`;
  } catch {
    // no or invalid referrer
  }
  return "/stops";
}

export default function StopDetailPage({ id }) {
  const [stop, setStop] = useState(null);
  const [error, setError] = useState("");
  const [lines, setLines] = useState(null);
  const [linesError, setLinesError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getStop(id).then(
      (data) => { if (!cancelled) setStop(data); },
      (e) => { if (!cancelled) setError(e.message); },
    );
    getStopLines(id).then(
      (data) => { if (!cancelled) setLines(data); },
      (e) => { if (!cancelled) setLinesError(e.message); },
    );
    return () => { cancelled = true; };
  }, [id]);

  useEffect(() => {
    if (stop) document.title = `${stop.name} – Think different Academy`;
  }, [stop]);

  return (
    <Layout>
      <a className="back-link" href={backHref()}>← Všechny zastávky</a>
      {error ? (
        <p className="notice notice--error" role="alert">{error}</p>
      ) : !stop ? (
        <p className="notice">Načítám zastávku…</p>
      ) : (
        <article className="stop-detail">
          <StopImage stop={stop} />
          <div>
            <h1 className="page-title">{stop.name}</h1>
            <section className="stop-detail__lines" aria-label="Linky na zastávce">
              {linesError ? (
                <p className="notice notice--error" role="alert">{linesError}</p>
              ) : !lines ? (
                <p>Načítám linky…</p>
              ) : lines.length === 0 ? (
                <p>Tuto zastávku zatím neobsluhuje žádná linka.</p>
              ) : (
                <ul>
                  {lines.map((line) => (
                    <li key={line.id}>
                      <a
                        href={`/linky/${line.id}`}
                        aria-label={`Linka ${line.number}: ${line.name}`}
                        title={line.name}
                      >
                        <LineBadge line={line} />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <ul className="features">
              {FEATURES.map(([key, label]) => (
                <li
                  key={key}
                  className={!stop[key] ? "feature" : WARNINGS.has(key) ? "feature feature--warning" : "feature feature--yes"}
                >
                  <span aria-hidden="true">{!stop[key] ? "✕" : WARNINGS.has(key) ? "⚠\u{FE0E}" : "✓"}</span> {label}
                  <span className="sr-only">: {stop[key] ? "ano" : "ne"}</span>
                </li>
              ))}
            </ul>
          </div>
          <Board stopId={id} />
        </article>
      )}
    </Layout>
  );
}
