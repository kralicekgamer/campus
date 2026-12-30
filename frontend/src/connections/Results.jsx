import { useEffect, useState } from "react";
import { getConnections } from "../api";
import Notice from "../shared/Notice";
import { ConnectionCard } from "./ConnectionCard";

export default function Results({ query }) {
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(null);
  const cursor = Number(query.cursor || 0);
  useEffect(() => {
    let cancelled = false;
    getConnections(query)
      .then((page) => {
        if (!cancelled) setPages([{ ...page, cursor }]);
      })
      .catch(() => {
        if (!cancelled) setFailed(cursor);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query, cursor]);

  async function load(next) {
    setFailed(null);
    setLoading(true);
    try {
      const page = await getConnections({ ...query, cursor: next });
      setPages((old) => [...old, { ...page, cursor: next }].sort((a, b) => a.cursor - b.cursor));
    } catch {
      setFailed(next);
    } finally {
      setLoading(false);
    }
  }

  const more = (label, next) =>
    next != null && (
      <button className="more-button" disabled={loading} onClick={() => load(next)}>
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
              expanded={window.location.hash === "#cesta-" + index}
            />
          );
        }),
      )}
      {pages[0]?.results.length === 0 && <Notice>Mezi těmito zastávkami není žádné spojení.</Notice>}
      {more("↓ Pozdější spojení", pages.at(-1)?.later)}
      {loading && <Notice>Hledám spojení…</Notice>}
      {failed !== null && (
        <Notice error retry={() => load(failed)}>
          Spojení se nepodařilo načíst.
        </Notice>
      )}
    </div>
  );
}
