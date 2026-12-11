import { useEffect, useState } from "react";
import { getNetwork } from "./api";
import Layout from "./Layout";
import LineBadge from "./LineBadge";
import NetworkMap from "./NetworkMap";
import { typeLabel } from "./lineStyle";
import { lineHref } from "./networkSchema";

export default function LinesPage() {
  const [network, setNetwork] = useState(null);
  const lines = network?.lines ?? null;
  const [error, setError] = useState("");
  const [hoveredId, setHoveredId] = useState(null);
  const [pinnedId, setPinnedId] = useState(null);
  const activeId = hoveredId ?? pinnedId;

  useEffect(() => {
    let cancelled = false;
    getNetwork()
      .then((data) => {
        if (cancelled) return;
        setNetwork(data);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Layout>
      <p className="eyebrow">Dopravní systém kampusu</p>
      <h1 className="page-title">Linky</h1>

      {error ? (
        <p className="notice notice--error" role="alert">{error}</p>
      ) : lines === null ? (
        <p className="notice">Načítám linky…</p>
      ) : lines.length === 0 ? (
        <p className="notice">Zatím tu nejsou žádné linky.</p>
      ) : (
        <>
          <ul className="line-list">
            {lines.map((line) => (
              <li key={line.id}>
                <a
                  className={activeId === line.id ? "line-card is-active" : "line-card"}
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

          <section className="network" aria-labelledby="network-title">
            <div className="network__head">
              <h2 id="network-title">Schéma sítě</h2>
              <p className="network__hint">V legendě zvýrazníte linku. Kliknutím na zastávku otevřete její detail.</p>
            </div>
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
