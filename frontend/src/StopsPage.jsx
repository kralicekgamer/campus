import { useEffect, useState } from "react";
import { getStopLines, getStops } from "./api";
import Layout from "./Layout";
import { textColorFor } from "./lineStyle";
import StopImage from "./StopImage";
import { highlightParts, searchStops } from "./search";

function initialQuery() {
  return new URLSearchParams(window.location.search).get("q") ?? "";
}

export default function StopsPage() {
  const [stops, setStops] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState(initialQuery);
  // Stop id -> lines serving it, from GET /v1/stops/{id}/lines. A stop whose lines fail to load
  // simply shows no badges; the card and its link to the stop detail still work.
  const [linesByStop, setLinesByStop] = useState({});

  useEffect(() => {
    getStops()
      .then(setStops)
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!stops) return undefined;
    let cancelled = false;
    Promise.all(stops.map((stop) => getStopLines(stop.id).catch(() => []))).then((results) => {
      if (cancelled) return;
      const byStop = {};
      stops.forEach((stop, i) => {
        byStop[stop.id] = results[i];
      });
      setLinesByStop(byStop);
    });
    return () => {
      cancelled = true;
    };
  }, [stops]);

  useEffect(() => {
    // Keep the query in the URL so it survives "back" from the detail page and can be shared.
    const url = query.trim() ? `?q=${encodeURIComponent(query)}` : window.location.pathname;
    window.history.replaceState(null, "", url);
  }, [query]);

  const results = stops ? searchStops(stops, query) : [];

  return (
    <Layout>
      <header className="stops-heading">
        <h1 className="page-title">Zastávky</h1>
        {stops?.length > 0 && (
          <div className="search">
            <label className="sr-only" htmlFor="stop-search">
              Hledat zastávku
            </label>
            <svg
              aria-hidden="true"
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <circle cx="10" cy="10" r="7" />
              <path d="m15 15 6 6" />
            </svg>
            <input
              id="stop-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Hledat zastávku"
              autoComplete="off"
            />
          </div>
        )}
      </header>

      {error ? (
        <p className="notice notice--error" role="alert">
          {error}
        </p>
      ) : stops === null ? (
        <p className="notice">Načítám zastávky…</p>
      ) : stops.length === 0 ? (
        <p className="notice">Zatím tu nejsou žádné zastávky.</p>
      ) : results.length === 0 ? (
        <p className="notice">Žádná zastávka neodpovídá „{query.trim()}“.</p>
      ) : (
        <ul className="stop-grid">
          {results.map((stop) => (
            <li key={stop.id}>
              {/* The card holds two sibling links: the stop detail and the line badges. */}
              <article className="stop-card">
                <a className="stop-card__link" href={`/stops/${stop.id}`}>
                  <StopImage stop={stop} />
                  {stop.is_on_request && <span className="badge">Na znamení</span>}
                  <span className="stop-card__name">
                    <span>
                      {highlightParts(stop.name, query).map((part, i) =>
                        part.match ? <mark key={i}>{part.text}</mark> : part.text,
                      )}
                    </span>
                  </span>
                </a>
                {linesByStop[stop.id]?.length > 0 && (
                  <ul className="stop-card__lines" aria-label={`Linky na zastávce ${stop.name}`}>
                    {linesByStop[stop.id].map((line) => (
                      <li key={line.id}>
                        <a
                          className="stop-card__line"
                          href={`/linky/${line.id}`}
                          style={{ background: line.color, color: textColorFor(line.color) }}
                          aria-label={`Linka ${line.number}: ${line.name}`}
                        >
                          <span className="stop-card__line-number">{line.number}</span>
                          <span className="stop-card__line-icon" aria-hidden="true">
                            ↗
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            </li>
          ))}
        </ul>
      )}
    </Layout>
  );
}
