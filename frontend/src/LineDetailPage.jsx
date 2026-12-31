import "./lines.css";
import Notice from "./shared/Notice";
import ErrorPage from "./shared/ErrorPage";
import useResource from "./shared/useResource";
import useStopLines from "./shared/useStopLines";
import { useEffect, useMemo, useState } from "react";
import { NotFoundError, getLine } from "./api";
import Layout from "./Layout";
import LineBadge from "./LineBadge";
import { typeLabel } from "./lineStyle";
import RouteDiagram from "./RouteDiagram";
import { orderedStops, pickRoute, routeStopIds } from "./lineRoutes";

function initialRouteId() {
  return new URLSearchParams(window.location.search).get("smer");
}

export default function LineDetailPage({ id }) {
  const { data: line, error } = useResource(getLine, id);
  const stopIds = useMemo(() => routeStopIds(line?.routes), [line]);
  const transfers = useStopLines(stopIds, line?.id);
  // Which direction is shown: ?smer=<route id> in the URL, else the first route.
  const [routeId, setRouteId] = useState(initialRouteId);

  function selectDirection(id) {
    setRouteId(id);
    const url = new URL(window.location.href);
    url.searchParams.set("smer", id);
    window.history.replaceState(null, "", url);
  }
  useEffect(() => {
    if (line) document.title = `Linka ${line.number} – Think different Academy`;
  }, [line]);

  const route = pickRoute(line?.routes, routeId);
  const stops = orderedStops(route);
  if (error)
    return (
      <ErrorPage
        error={error}
        title={error instanceof NotFoundError ? "Linka nebyla nalezena" : "Linku se nepodařilo načíst"}
        href="/linky"
        label="Všechny linky"
      />
    );

  return (
    <Layout>
      <a className="back-link" href="/linky">
        ← Všechny linky
      </a>
      {!line ? (
        <Notice>Načítám linku…</Notice>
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
            <Notice>Tato linka zatím nemá žádnou trasu.</Notice>
          ) : (
            <>
              {line.routes.length > 1 ? (
                <fieldset className="direction-switch">
                  <legend>Směr jízdy</legend>
                  {line.routes.map((option) => (
                    <label className="direction-switch__option" key={option.id}>
                      <input
                        type="radio"
                        name="smer"
                        value={option.id}
                        checked={option.id === route.id}
                        onChange={() => selectDirection(option.id)}
                      />
                      <span>{option.direction}</span>
                    </label>
                  ))}
                </fieldset>
              ) : (
                <p className="direction-single">Směr {route.direction}</p>
              )}
              <h2 className="sr-only">Zastávky ve směru {route.direction}</h2>
              {stops.length === 0 ? (
                <Notice>Tento směr zatím nemá žádné zastávky.</Notice>
              ) : (
                <RouteDiagram key={route.id} line={line} stops={stops} transfers={transfers} />
              )}
            </>
          )}
        </article>
      )}
    </Layout>
  );
}
