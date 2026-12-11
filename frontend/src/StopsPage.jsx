import { useEffect, useState } from "react";
import { getStopLines, getStops } from "./api";
import Layout from "./Layout";
import StopImage from "./StopImage";
import { highlightParts, searchStops } from "./search";

function initialQuery() {
  return new URLSearchParams(window.location.search).get("q") ?? "";
}

export default function StopsPage() {
  const [stops, setStops] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState(initialQuery);
  const [linesByStop, setLinesByStop] = useState({});

  useEffect(() => {
    getStops().then(setStops).catch((e) => setError(e.message));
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
      <p className="eyebrow">Dopravní systém kampusu</p>
      <h1 className="page-title">Zastávky</h1>

      {error ? (
        <p className="notice notice--error" role="alert">{error}</p>
      ) : stops === null ? (
        <p className="notice">Načítám zastávky…</p>
      ) : stops.length === 0 ? (
        <p className="notice">Zatím tu nejsou žádné zastávky.</p>
      ) : (
        <>
          <div className="search">
            <label htmlFor="stop-search">Hledat zastávku</label>
            <input
              id="stop-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Např. Ada, hub, kernel…"
              autoComplete="off"
            />
            <p className="search__count" aria-live="polite">
              {query.trim() ? `Nalezeno ${results.length} z ${stops.length}` : `${stops.length} zastávek`}
            </p>
          </div>

          {results.length === 0 ? (
            <p className="notice">Žádná zastávka neodpovídá „{query.trim()}“.</p>
          ) : (
            <ul className="stop-grid">
              {results.map((stop) => (
                <li key={stop.id}>
                  <a className="stop-card" href={`/stops/${stop.id}`}>
                    <StopImage stop={stop} />
                    {stop.is_on_request && <span className="badge">Na znamení</span>}
                    <span className="stop-card__stripe">
                      {linesByStop[stop.id]?.map((line) => (
                        <span key={line.id} style={{ backgroundColor: line.color }} title={`Linka ${line.number}`}>
                          <span className="sr-only">Linka {line.number}</span>
                        </span>
                      ))}
                    </span>
                    <span className="stop-card__name">
                      <span>
                        {highlightParts(stop.name, query).map((part, i) =>
                          part.match ? <mark key={i}>{part.text}</mark> : part.text,
                        )}
                      </span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Layout>
  );
}
