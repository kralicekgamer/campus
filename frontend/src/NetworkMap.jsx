import { useMemo } from "react";
import { VIEW_BOX, buildSchema, labelPosition, lineHref } from "./networkSchema";
import { textColorFor } from "./lineStyle";

// Schematic of the network below the line cards. Each coloured route is a link to the
// same line detail as its card; hovering or focusing a route or card highlights it.
export default function NetworkMap({ lineDetails, stops, activeId, pinnedId, onHover, onPin }) {
  const schema = useMemo(() => buildSchema(lineDetails, stops), [lineDetails, stops]);
  const colorOf = (line) => line.color;
  const description = schema.routes
    .map((r) => `Linka ${r.line.number} (${r.line.name}): ${r.stopNames.join(", ")}.`)
    .join(" ");

  if (schema.routes.length === 0) {
    return <p className="notice">Pro schéma sítě zatím nejsou k dispozici trasy linek.</p>;
  }

  return (
    <>
      <div className="network__chips" role="group" aria-label="Zvýraznit linku na schématu">
        {schema.routes.map(({ line }) => (
          <button
            key={line.id}
            type="button"
            aria-pressed={pinnedId === line.id}
            aria-label={`Linka ${line.number}: ${line.name}`}
            style={{ "--line-color": line.color, "--chip-text": textColorFor(line.color) }}
            onClick={() => onPin(pinnedId === line.id ? null : line.id)}
          >
            {line.number}
          </button>
        ))}
      </div>

      <div className="network__scroll">
        <svg
          className={activeId ? "network-map has-active" : "network-map"}
          viewBox={`0 0 ${VIEW_BOX.width} ${VIEW_BOX.height}`}
          role="group"
          aria-labelledby="network-map-title"
          aria-describedby="network-map-desc"
        >
          <title id="network-map-title">Schéma sítě linek v kampusu</title>
          <desc id="network-map-desc">{description}</desc>

          {schema.routes.map(({ line, d }) => (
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
                className={activeId === line.id ? "network-map__route is-active" : "network-map__route"}
                stroke={line.color}
              />
              <path d={d} className="network-map__hit" />
            </a>
          ))}

          {/* Where routes meet, the wide tap areas overlap. A narrow copy of each route on top
              makes a tap on the visible line itself always open that line. Keyboard and screen
              readers use the links above, so these copies are hidden from them. */}
          {schema.routes.map(({ line, d }) => (
            <a
              key={line.id}
              href={lineHref(line)}
              className="network-map__precise"
              tabIndex={-1}
              aria-hidden="true"
              onMouseEnter={() => onHover(line.id)}
              onMouseLeave={() => onHover(null)}
            >
              <path d={d} className="network-map__hit network-map__hit--precise" />
            </a>
          ))}

          {schema.routes.map(({ line, d, length }) => (
            <path
              key={line.id}
              d={d}
              className={activeId === line.id ? "network-map__trace is-active" : "network-map__trace"}
              stroke={line.color}
              strokeDasharray={length}
              style={{ "--len": length }}
              aria-hidden="true"
            />
          ))}

          {schema.stops.map((stop) => {
            const [lx, ly, anchor] = labelPosition(stop);
            const onActive = activeId && stop.lines.some((l) => l.id === activeId);
            const className = [
              "network-map__stop",
              stop.isTransfer && "is-transfer",
              onActive && "on-active",
            ].filter(Boolean).join(" ");
            return (
              <g key={stop.id} className={className} aria-hidden="true">
                {stop.isTransfer ? (
                  stop.lines.map((line, i) => (
                    <circle
                      key={line.id}
                      cx={stop.x}
                      cy={stop.y}
                      r={17 - i * 6}
                      fill={i === stop.lines.length - 1 ? "#fff" : colorOf(line)}
                      stroke={colorOf(line)}
                      strokeWidth={5}
                    />
                  ))
                ) : (
                  <circle cx={stop.x} cy={stop.y} r={10} fill={colorOf(stop.lines[0])} />
                )}
                <text x={lx} y={ly} textAnchor={anchor}>{stop.name}</text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="network__legend">
        {schema.routes.map(({ line }) => (
          <span key={line.id}>
            <i style={{ "--c": line.color }} />
            {line.number} {line.name}
          </span>
        ))}
        {schema.stops.some((s) => s.isTransfer) && (
          <span><i className="network__legend-transfer" />Přestupní stanice</span>
        )}
      </div>
    </>
  );
}
