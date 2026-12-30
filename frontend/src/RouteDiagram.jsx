import { textColorFor } from "./lineStyle";
import "./routeDiagram.css";

// Route of one direction as a straight line in the line's colour. Stops go left to right in
// travel order (the destination is always on the right) with their names diagonally above.
// Connecting lines branch below the horizontal route. On narrow screens they sit next to the stop name.
export default function RouteDiagram({ line, stops, transfers }) {
  return (
    <div
      className="route-diagram-wrap surface"
      style={{ "--line-color": line.color, "--stop-count": stops.length }}
    >
      <ol className="route-diagram">
        {stops.map((stop) => {
          const others = transfers[stop.id] ?? [];
          return (
            <li
              key={`${stop.id}-${stop.position}`}
              className={others.length ? "route-diagram__stop has-transfer" : "route-diagram__stop"}
            >
              <div className="route-diagram__node">
                <span className="route-diagram__marker" aria-hidden="true" />
                <div className="route-diagram__label">
                  <a className="route-diagram__name" href={`/stops/${stop.id}`}>
                    {stop.name}
                  </a>
                  {others.length > 0 && (
                    <ul
                      className="route-diagram__transfers"
                      aria-label={`Návazné linky na zastávce ${stop.name}`}
                    >
                      {others.map((other) => (
                        <li
                          key={other.id}
                          className="route-diagram__transfer"
                          style={{ "--transfer-color": other.color }}
                        >
                          <span className="route-diagram__transfer-label" aria-hidden="true">
                            Přestup
                          </span>
                          <a
                            className="route-diagram__transfer-line"
                            href={`/linky/${other.id}`}
                            style={{ background: other.color, color: textColorFor(other.color) }}
                            aria-label={`Linka ${other.number}: ${other.name}`}
                          >
                            {other.number}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
