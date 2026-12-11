import { textColorFor } from "./lineStyle";
import "./routeDiagram.css";

// Route of one direction as a straight line in the line's colour. Stops go left to right in
// travel order (the destination is always on the right) with their names diagonally above.
// Below a transfer stop a short branch in the connecting line's colour leads to that line's
// designation. On narrow screens the same list turns vertical (see routeDiagram.css).
export default function RouteDiagram({ line, stops, transfers }) {
  return (
    <div className="route-diagram-wrap" style={{ "--line-color": line.color, "--stop-count": stops.length }}>
      <ol className="route-diagram">
        {stops.map((stop) => {
          const others = transfers[stop.id] ?? [];
          return (
            <li
              key={`${stop.id}-${stop.position}`}
              className={others.length ? "route-diagram__stop has-transfer" : "route-diagram__stop"}
            >
              <span className="route-diagram__node">
                <span className="route-diagram__marker" aria-hidden="true" />
                <a className="route-diagram__name" href={`/stops/${stop.id}`}>
                  <span>{stop.name}</span>
                </a>
              </span>
              {others.length > 0 && (
                <ul className="route-diagram__transfers" aria-label={`Přestup na zastávce ${stop.name}`}>
                  {others.map((other) => (
                    <li key={other.id} className="route-diagram__transfer" style={{ "--transfer-color": other.color }}>
                      <span className="route-diagram__branch" aria-hidden="true" />
                      <span className="route-diagram__transfer-label" aria-hidden="true">Přestup</span>
                      <a
                        className="route-diagram__transfer-line"
                        href={`/linky/${other.id}`}
                        style={{ background: other.color, color: textColorFor(other.color) }}
                        aria-label={`Přestup na linku ${other.number}: ${other.name}`}
                      >
                        {other.number}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
