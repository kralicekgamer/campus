import { useEffect, useState } from "react";
import { NotFoundError, getLine, getStopLines } from "./api";
import Layout from "./Layout";
import LineBadge from "./LineBadge";
import { typeLabel } from "./lineStyle";
import RouteDiagram from "./RouteDiagram";
import { orderedStops, pickRoute, routeStopIds, transferLines } from "./lineRoutes";

function initialRouteId() {
  return new URLSearchParams(window.location.search).get("smer");
}

export default function LineDetailPage({ id }) {
  const [line, setLine] = useState(null);
  const [error, setError] = useState(null);
  // Which direction is shown: ?smer=<route id> in the URL, else the first route.
  const [routeId] = useState(initialRouteId);
  // Stop id -> other lines serving it, from GET /v1/stops/{id}/lines. Empty until loaded;
  // if it fails the diagram is shown without transfers.
  const [transfers, setTransfers] = useState({});

  useEffect(() => {
    getLine(id).then(setLine).catch(setError);
  }, [id]);

  useEffect(() => {
    if (!line) return undefined;
    let cancelled = false;
    const stopIds = routeStopIds(line.routes);
    Promise.all(stopIds.map((stopId) => getStopLines(stopId).catch(() => [])))
      .then((results) => {
        if (cancelled) return;
        const byStop = {};
        stopIds.forEach((stopId, i) => {
          const others = transferLines(results[i], line.id);
          if (others.length) byStop[stopId] = others;
        });
        setTransfers(byStop);
      });
    return () => {
      cancelled = true;
    };
  }, [line]);

  useEffect(() => {
    if (line) document.title = `Linka ${line.number} – Think different Academy`;
  }, [line]);

  const route = pickRoute(line?.routes, routeId);

  return (
    <Layout>
      <a className="back-link" href="/linky">← Všechny linky</a>
      {error ? (
        <p className="notice notice--error" role="alert">
          {error.message}
          {error instanceof NotFoundError && " Vyberte prosím linku ze seznamu."}
        </p>
      ) : !line ? (
        <p className="notice">Načítám linku…</p>
      ) : (
        <article className="line-detail" style={{ "--line-color": line.color }}>
          <header className="line-detail__header">
            <LineBadge line={line} large />
            <div>
              <p className="eyebrow line-type">{typeLabel(line.type)}</p>
              <h1 className="page-title line-detail__title">{line.name}</h1>
            </div>
          </header>

          {!route ? (
            <p className="notice">Tato linka zatím nemá žádnou trasu.</p>
          ) : (
            <>
              <h2 className="sr-only">Zastávky trasy</h2>
              {orderedStops(route).length === 0 ? (
                <p className="notice">Tento směr zatím nemá žádné zastávky.</p>
              ) : (
                <RouteDiagram line={line} stops={orderedStops(route)} transfers={transfers} />
              )}
            </>
          )}
        </article>
      )}
    </Layout>
  );
}
