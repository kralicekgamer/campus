import { useEffect, useMemo, useState } from "react";
import { buildSchema, lineHref } from "./networkSchema";

function Station({ stop, activeId }) {
  const active = stop.lines.some((l) => l.id === activeId);
  const transfer = stop.isTransfer;
  const outlined = stop.isOnRequest && !transfer;
  const radius = transfer ? 15 : 9;
  const lineColor = stop.lines[0].color;
  const requestLabel = stop.isOnRequest ? ", zastávka na znamení" : "";
  const label = stop.label;
  return (
    <a
      href={`/stops/${stop.id}`}
      aria-label={`${stop.name}${requestLabel}, linky ${stop.lines.map((l) => l.number).join(", ")}`}
      className={`network-map__stop${transfer ? " is-transfer" : ""}${active ? " on-active" : ""}`}
      transform={`translate(${stop.x} ${stop.y})`}
    >
      <circle r={radius + 5} fill="transparent" className="network-map__target" />
      {label.leader && (
        <line x2={label.x - stop.x} y2={label.y - stop.y} stroke="#839db4" strokeWidth="1.5" />
      )}
      <circle
        r={outlined ? radius - 2 : radius}
        fill={transfer || outlined ? "white" : lineColor}
        stroke={outlined ? lineColor : undefined}
        strokeWidth={outlined ? 4 : undefined}
      />
      {transfer &&
        stop.lines.map((line, i) => (
          <circle
            key={line.id}
            r="12"
            fill="none"
            stroke={line.color}
            strokeWidth="6"
            pathLength={stop.lines.length}
            strokeDasharray={`1 ${stop.lines.length - 1}`}
            transform={`rotate(${-90 + (i * 360) / stop.lines.length})`}
          />
        ))}
      <text transform={`translate(${label.x - stop.x} ${label.y - stop.y})`} textAnchor="middle">
        {label.lines.map((part, i) => (
          <tspan key={i} x="0" y={5 + 19 * (i - (label.lines.length - 1) / 2)}>
            {part}
          </tspan>
        ))}
      </text>
    </a>
  );
}

export default function NetworkMap({ lineDetails, stops, activeId, pinnedId, onHover, onPin }) {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (!cancelled) setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const schema = useMemo(() => {
    if (!loaded) return buildSchema(lineDetails, stops);
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = "800 16px Dosis, sans-serif";
    return buildSchema(lineDetails, stops, (text) => ctx.measureText(text).width);
  }, [lineDetails, stops, loaded]);
  const lines = lineDetails.filter((l) => schema.routes.some((r) => r.line.id === l.id));
  if (!lines.length) return <p className="notice">Pro schéma sítě zatím nejsou k dispozici trasy linek.</p>;

  return (
    <>
      <div className="network__scroll">
        <svg
          className={activeId ? "network-map has-active" : "network-map"}
          viewBox={`${schema.left} ${schema.top} ${schema.width} ${schema.height}`}
          style={{ minWidth: schema.width * 0.86, maxWidth: schema.width * 1.1 }}
          role="group"
          aria-labelledby="network-map-title"
          aria-describedby="network-map-desc"
        >
          <title id="network-map-title">Schéma sítě linek v kampusu</title>
          <desc id="network-map-desc">
            {schema.routes.map((r) => `Linka ${r.line.number}: ${r.stopNames.join(", ")}.`).join(" ")}
          </desc>
          {schema.routes.map(({ line, d, length }) => (
            <a
              key={line.id}
              href={lineHref(line)}
              className="network-map__link"
              aria-label={`Linka ${line.number}: ${line.name}, detail linky`}
              onMouseEnter={() => onHover(line.id)}
              onMouseLeave={() => onHover(null)}
              onFocus={() => onHover(line.id)}
              onBlur={() => onHover(null)}
            >
              <path d={d} className="network-map__halo" />
              <path
                d={d}
                stroke={line.color}
                className={activeId === line.id ? "network-map__route is-active" : "network-map__route"}
              />
              <path d={d} className="network-map__hit" />
              <path
                d={d}
                stroke={line.color}
                strokeDasharray={length}
                style={{ "--len": length }}
                className={activeId === line.id ? "network-map__trace is-active" : "network-map__trace"}
              />
            </a>
          ))}
          {schema.stops.map((stop) => (
            <Station key={stop.id} stop={stop} activeId={activeId} />
          ))}
        </svg>
      </div>
      <div className="network__legend" role="group" aria-label="Legenda schématu sítě">
        {lines.map((line) => (
          <button
            type="button"
            key={line.id}
            aria-pressed={pinnedId === line.id}
            onMouseEnter={() => onHover(line.id)}
            onMouseLeave={() => onHover(null)}
            onClick={() => onPin(pinnedId === line.id ? null : line.id)}
          >
            <i style={{ "--c": line.color }} />
            {line.number} {line.name}
          </button>
        ))}
        {schema.stops.some((s) => s.isTransfer) && (
          <span>
            <i className="network__legend-transfer" />
            Přestupní stanice
          </span>
        )}
        {schema.stops.some((s) => s.isOnRequest && !s.isTransfer) && (
          <span>
            <i className="network__legend-on-request" aria-hidden="true" />
            Zastávka na znamení
          </span>
        )}
      </div>
    </>
  );
}
