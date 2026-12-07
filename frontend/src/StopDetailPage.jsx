import { useEffect, useState } from "react";
import { getStop } from "./api";
import Layout from "./Layout";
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

  useEffect(() => {
    getStop(id).then(setStop).catch((e) => setError(e.message));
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
            <p className="eyebrow">Zastávka</p>
            <h1 className="page-title">{stop.name}</h1>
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
        </article>
      )}
    </Layout>
  );
}
