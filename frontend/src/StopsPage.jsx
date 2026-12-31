import "./stops.css";
import Notice from "./shared/Notice";
import useResource from "./shared/useResource";
import useStopLines from "./shared/useStopLines";
import { useEffect, useMemo, useState } from "react";
import { getStops } from "./api";
import Layout from "./Layout";
import { textColorFor } from "./lineStyle";
import StopImage from "./StopImage";
import { highlightParts, searchStops } from "./search";

function initialQuery() {
  return new URLSearchParams(window.location.search).get("q") ?? "";
}

export default function StopsPage() {
  const { data: stops, error } = useResource(getStops);
  const [query, setQuery] = useState(initialQuery);
  const stopIds = useMemo(() => stops?.map((stop) => stop.id) ?? [], [stops]);
  const linesByStop = useStopLines(stopIds);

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
        <Notice error retry={() => window.location.reload()}>
          {error.message}
        </Notice>
      ) : stops === null ? (
        <Notice>Načítám zastávky…</Notice>
      ) : stops.length === 0 ? (
        <Notice>Zatím tu nejsou žádné zastávky.</Notice>
      ) : results.length === 0 ? (
        <Notice>Žádná zastávka neodpovídá „{query.trim()}“.</Notice>
      ) : (
        <ul className="stop-grid">
          {results.map((stop) => (
            <li key={stop.id}>
              {/* The card holds two sibling links: the stop detail and the line badges. */}
              <article className="stop-card surface">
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
