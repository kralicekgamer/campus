import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getConnections, InvalidConnectionError } from "../api";
import Notice from "../shared/Notice";
import { ConnectionCard } from "./ConnectionCard";
import { resultTarget } from "./returnToResults";

export default function Results({ query, formReady }) {
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(null);
  const cursor = Number(query.cursor || 0);
  const [saved] = useState(() => window.history.state?.connections);
  const target = resultTarget(window.location.hash);
  const [expanded, setExpanded] = useState(() => saved?.expanded ?? target?.expanded ?? []);
  const restored = useRef(false);

  // Ukládáme jen stav zobrazení u konkrétní položky historie. Jízdní řády načteme znovu.
  useEffect(() => {
    function save() {
      if (!pages.length) return;
      const connections = { cursors: pages.map((page) => page.cursor), expanded, y: window.scrollY };
      window.history.replaceState({ ...window.history.state, connections }, "");
    }
    window.addEventListener("pagehide", save);
    return () => window.removeEventListener("pagehide", save);
  }, [pages, expanded]);

  // Formulář i výsledky mění výšku stránky po načtení.
  const cardId = target?.id;
  useLayoutEffect(() => {
    if (restored.current || !formReady || !pages.length) return;
    restored.current = true;
    if (saved) window.scrollTo(0, saved.y);
    else if (cardId) document.getElementById(cardId)?.scrollIntoView();
  }, [formReady, pages, saved, cardId]);

  async function load(cursors, signal) {
    setFailed(null);
    setLoading(true);
    try {
      // Po dlouhém listování neposílej všechny požadavky na server najednou.
      const results = [];
      for (const cursor of cursors) {
        const page = await getConnections({ ...query, cursor }, signal);
        results.push({ ...page, cursor });
      }
      if (!signal?.aborted) setPages((old) => [...old, ...results].sort((a, b) => a.cursor - b.cursor));
    } catch (error) {
      if (!signal?.aborted) setFailed({ cursors, error });
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    load(saved?.cursors ?? [cursor], controller.signal);
    return () => controller.abort();
  }, [query, cursor, saved]);

  const invalid = failed?.error instanceof InvalidConnectionError;
  const more = (label, next) =>
    next != null && (
      <button className="more-button" disabled={loading} onClick={() => load([next])}>
        {label}
      </button>
    );
  return (
    <div className="connection-results">
      {more("↑ Dřívější spojení", pages[0]?.earlier)}
      {pages.flatMap((page) =>
        page.results.map((result, i) => {
          const index = page.cursor + i;
          return (
            <ConnectionCard
              key={index}
              result={result}
              index={index}
              query={{ ...query, cursor: page.cursor }}
              expanded={expanded.includes(index)}
              onToggle={() =>
                setExpanded((old) => (old.includes(index) ? old.filter((n) => n !== index) : [...old, index]))
              }
            />
          );
        }),
      )}
      {pages[0]?.results.length === 0 && <Notice>Mezi těmito zastávkami není žádné spojení.</Notice>}
      {more("↓ Pozdější spojení", pages.at(-1)?.later)}
      {loading && <Notice>Hledám spojení…</Notice>}
      {failed && (
        <Notice error retry={invalid ? undefined : () => load(failed.cursors)}>
          {invalid ? (
            <>
              {failed.error.message} <a href="/spojeni">Nové hledání</a>
            </>
          ) : (
            "Spojení se nepodařilo načíst."
          )}
        </Notice>
      )}
    </div>
  );
}
