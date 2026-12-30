import { ROAD_Y } from "../introGeometry";

/* Původní plochá podoba kulis. */

// Silueta kampusu za silnicí: [x, šířka, výška] v jednotkách světa.
export const BUILDINGS = [
  [-88, 9, 8],
  [-78, 6, 12],
  [-71, 10, 7],
  [-60, 7, 14.5],
  [-52, 11, 9],
  [-40, 6, 16],
  [-33, 9, 10.5],
  [-23, 7, 14],
  [-15, 11, 8],
  [-3, 7, 12.5],
  [5, 10, 7.5],
  [16, 8, 11],
];
export const TREES = [-80, -62.5, -42, -24.5, -5, 13.5];

function City() {
  return (
    <>
      {BUILDINGS.map(([x, width, height], i) => (
        <g key={x}>
          <rect
            x={x}
            y={ROAD_Y - height}
            width={width}
            height={height}
            rx="0.7"
            fill="#ffffff"
            fillOpacity={i % 2 ? 0.07 : 0.11}
          />
          {Array.from({ length: Math.floor(height / 2.6) * 3 }, (_, w) => (
            <rect
              key={w}
              x={x + 1.1 + (w % 3) * ((width - 3.4) / 2)}
              y={ROAD_Y - height + 1.4 + Math.floor(w / 3) * 2.4}
              width="1.2"
              height="1.1"
              rx="0.25"
              fill={(w * 7 + i * 3) % 5 === 0 ? "#91f5ad" : "#ffffff"}
              fillOpacity={(w * 7 + i * 3) % 5 === 0 ? 0.55 : 0.1}
            />
          ))}
        </g>
      ))}
      {TREES.map((x) => (
        <g key={x}>
          <path d={`M${x} ${ROAD_Y}V${ROAD_Y - 3}`} stroke="#6dd4b1" strokeOpacity="0.5" strokeWidth="0.35" />
          <circle cx={x} cy={ROAD_Y - 4.2} r="2" fill="#49b3b4" fillOpacity="0.55" />
          <circle cx={x + 0.9} cy={ROAD_Y - 3.3} r="1.4" fill="#6dd4b1" fillOpacity="0.5" />
        </g>
      ))}
    </>
  );
}

/**
 * Vrstvy města od nejvzdálenější. box = [x, y, šířka, výška] ve světě,
 * pan / travel = jak moc vrstva následuje kameru při dojezdu a při oddálení (paralaxa).
 */
export const CITY_LAYERS = [{ box: [-90, 81, 116, 17], pan: 0.55, travel: 0, step: 0.5, Art: City }];

export function SceneryDefs() {
  return null;
}

/** Označník zastávky; box je vztažený k patě sloupku. */
export const SIGN_BOX = [-3, -13, 6, 13.5];
export function Sign() {
  return (
    <>
      <path d="M0 0V-9.4" stroke="#ffffff" strokeWidth="0.42" strokeLinecap="round" />
      <circle cy="-10.4" r="2" fill="#91f5ad" stroke="#ffffff" strokeWidth="0.42" />
      <rect x="-1" y="-11.4" width="2" height="1.7" rx="0.4" fill="#0257a5" />
      <rect x="-0.7" y="-11.1" width="1.4" height="0.6" rx="0.15" fill="#91f5ad" />
      <circle cx="-0.5" cy="-9.6" r="0.25" fill="#0257a5" />
      <circle cx="0.5" cy="-9.6" r="0.25" fill="#0257a5" />
      <rect x="-1.3" y="-7.7" width="2.6" height="2" rx="0.35" fill="#ffffff" />
      <path d="M-0.8 -7.1H0.8M-0.8 -6.4H0.3" stroke="#2592b8" strokeWidth="0.26" strokeLinecap="round" />
    </>
  );
}
