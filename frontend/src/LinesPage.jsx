import "./lines.css";
import Notice from "./shared/Notice";
import useResource from "./shared/useResource";
import { useState } from "react";
import { getNetwork } from "./api";
import Layout from "./Layout";
import LineBadge from "./LineBadge";
import NetworkMap from "./NetworkMap";
import { typeLabel } from "./lineStyle";
import { lineHref } from "./networkSchema";

export default function LinesPage() {
  const { data: network, error } = useResource(getNetwork);
  const lines = network?.lines ?? null;

  const [hoveredId, setHoveredId] = useState(null);
  const [pinnedId, setPinnedId] = useState(null);
  const activeId = hoveredId ?? pinnedId;

  return (
    <Layout>
      <h1 className="page-title">Linky</h1>

      {error ? (
        <Notice error retry={() => window.location.reload()}>
          {error.message}
        </Notice>
      ) : lines === null ? (
        <Notice>Načítám linky…</Notice>
      ) : lines.length === 0 ? (
        <Notice>Zatím tu nejsou žádné linky.</Notice>
      ) : (
        <>
          <ul className="line-list">
            {lines.map((line) => (
              <li key={line.id}>
                <a
                  className={activeId === line.id ? "line-card surface is-active" : "line-card surface"}
                  href={lineHref(line)}
                  style={{ "--line-color": line.color }}
                  aria-label={`Linka ${line.number}: ${line.name}, ${typeLabel(line.type)}`}
                  onMouseEnter={() => setHoveredId(line.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(line.id)}
                  onBlur={() => setHoveredId(null)}
                >
                  <LineBadge line={line} />
                  <span className="line-card__body">
                    <span className="line-card__name">{line.name}</span>
                    <span className="line-card__meta line-type">{typeLabel(line.type)}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>

          <section className="network surface" aria-labelledby="network-title">
            <h2 id="network-title" className="network__title">
              Schéma sítě
            </h2>
            <NetworkMap
              lineDetails={lines}
              stops={network.stops}
              activeId={activeId}
              pinnedId={pinnedId}
              onHover={setHoveredId}
              onPin={setPinnedId}
            />
          </section>
        </>
      )}
    </Layout>
  );
}
