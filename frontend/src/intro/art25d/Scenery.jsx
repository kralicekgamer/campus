import { ROAD_Y } from "../introGeometry";
import { BUILDINGS, TREES } from "../art2d/Scenery";
import { SLOPE, frontFace, sideFace, sidePatch, topFace } from "./projection";

/* Kulisy v 2.5D. Okna stejného druhu jsou spojená do jedné cesty, aby se vrstva vykreslila levně. */

const GROUND_END = 31; // pravý okraj miniaturního světa
const BASE = ROAD_Y - 1.75; // pata domů stojí za chodníkem

/* ---------- obzor ---------- */
const FAR = [
  [-92, 8, 11],
  [-83, 6, 16],
  [-74, 9, 12.5],
  [-64, 5, 18],
  [-56, 8, 13],
  [-46, 6, 17.5],
  [-36, 5, 14],
  [-28, 8, 18.5],
  [-17, 6, 13],
  [-9, 7, 17],
  [1, 5, 14.5],
  [9, 8, 18],
  [20, 6, 12.5],
];
const CLOUDS = [
  [-68, 80.5, 1],
  [-41, 81.5, 0.8],
  [-20, 79.5, 1.1],
  [6, 81, 0.9],
];

/** Mraky mají vlastní vrstvu, protože po obloze pomalu plynou. */
function Clouds() {
  return CLOUDS.map(([x, y, s]) => (
    <path
      key={x}
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 0a1.5 1.5 0 0 1 .5-2.9a2.3 2.3 0 0 1 4.3-.7a1.8 1.8 0 0 1 2.6 1.4a1.1 1.1 0 0 1 .2 2.200Z"
      fill="#ffffff"
      fillOpacity="0.12"
    />
  ));
}

function Horizon() {
  const parts = FAR.map(([x, w, h]) => [x, BASE - 0.8, w, h, 2]);
  return (
    <>
      <path d={parts.map((b) => frontFace(...b)).join("")} fill="#ffffff" fillOpacity="0.055" />
      <path d={parts.map((b) => topFace(...b)).join("")} fill="#ffffff" fillOpacity="0.11" />
      <path d={parts.map((b) => sideFace(...b)).join("")} fill="#023e77" fillOpacity="0.15" />
    </>
  );
}

/* ---------- domy ---------- */
/* Barvy domů jsou schválně blízko pozadí, aby bílý autobus zůstal nejkontrastnějším prvkem. */
const ROOF = "#58abca";
const ROOF_INNER = "#3a94c0";
const DARK = { fill: "#0a559b", fillOpacity: 0.5 };
const LIT = { fill: "url(#intro-window-lit)", fillOpacity: 0.8 };
const SIDE_DARK = { fill: "#023e77", fillOpacity: 0.5 };
const SIDE_LIT = { fill: "#5cc79f", fillOpacity: 0.7 };

/** Kvádr domu. */
function Block({ x, base = BASE, w, h, d, wall = "a" }) {
  const top = base - h;
  return (
    <>
      <path d={sideFace(x, base, w, h, d)} fill="url(#intro-wall-side)" />
      <path d={topFace(x, base, w, h, d)} fill={ROOF} />
      <path d={frontFace(x, base, w, h)} fill={`url(#intro-wall-${wall})`} />
      <path d={`M${x} ${top + 0.08}h${w}`} stroke="#ffffff" strokeOpacity="0.26" strokeWidth="0.16" />
    </>
  );
}

/** Zapuštěná plocha střechy za atikou. */
const Inset = ({ x, base = BASE, w, h, d, fill = ROOF_INNER }) => (
  <path d={topFace(x + 0.55, base, w - 0.7, h + 0.12, d - 0.75)} fill={fill} />
);

/** Okna čela a boku. Stejný druh je v jedné cestě. */
function Windows({ x, base = BASE, w, h, d, seed, cols = 3, floors = Math.floor(h / 2.6) }) {
  const top = base - h;
  const paths = { dark: "", lit: "", sills: "", sideDark: "", sideLit: "" };
  for (let row = 0; row < floors; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const wx = x + 1.1 + (cols > 1 ? (col * (w - 3.4)) / (cols - 1) : 0);
      const wy = top + 2.5 + row * 2.4;
      paths[((row * cols + col) * 7 + seed * 3) % 5 === 0 ? "lit" : "dark"] += frontFace(wx, wy, 1.2, 1.1);
      paths.sills += `M${(wx - 0.1).toFixed(2)} ${(wy + 0.09).toFixed(2)}h1.4`;
    }
    const sy = top + 1.4 + row * 2.4;
    paths[(row + seed) % 4 === 0 ? "sideLit" : "sideDark"] += sidePatch(x + w, d, 0.16, 0.42, sy, 1.1);
    paths[(row * 3 + seed) % 5 === 1 ? "sideLit" : "sideDark"] += sidePatch(x + w, d, 0.58, 0.84, sy, 1.1);
  }
  return (
    <>
      <path d={paths.dark} {...DARK} />
      <path d={paths.lit} {...LIT} />
      <path d={paths.sills} stroke="#ffffff" strokeOpacity="0.2" strokeWidth="0.14" />
      <path d={paths.sideDark} {...SIDE_DARK} />
      <path d={paths.sideLit} {...SIDE_LIT} />
    </>
  );
}

/** Keříky na střeše. */
const roofGreens = (x, y, w) =>
  Array.from({ length: Math.round(w / 1.1) }, (_, i) => (
    <circle
      key={i}
      cx={x + 0.55 + i * 1.1}
      cy={y - 0.2 - (i % 2) * 0.12}
      r={0.62 + (i % 3) * 0.1}
      fill="url(#intro-leaf-far)"
    />
  ));

/** Kolej: plochá střecha s nástavbou. */
function Flat({ x, w, h, d, seed, wall }) {
  const unit = [x + w * 0.28 + 0.7, BASE - h - 0.38, Math.min(w * 0.32, 2.4), 0.8, 1];
  return (
    <>
      <Block {...{ x, w, h, d, wall }} />
      <Inset {...{ x, w, h, d }} />
      <path d={sideFace(...unit)} fill="#0b5499" />
      <path d={topFace(...unit)} fill="#79c3cf" />
      <path d={frontFace(...unit)} fill="#2f8bbd" />
      <Windows {...{ x, w, h, d, seed }} />
    </>
  );
}

/** Ustupující dům se zelenou terasou. */
function Steps({ x, w, h, d, seed, wall }) {
  const low = h * 0.62;
  const upperX = x + 0.5;
  const upperW = w * 0.58;
  const upperBase = BASE - low - 0.4;
  return (
    <>
      <Block {...{ x, w, h: low, d, wall }} />
      <Inset {...{ x, w, h: low, d }} />
      <Block x={upperX} base={upperBase} w={upperW} h={h - low} d={d * 0.6} wall={wall} />
      <Windows x={upperX} base={upperBase} w={upperW} h={h - low} d={d * 0.6} seed={seed + 1} cols={2} />
      {roofGreens(upperX + upperW + 0.7, BASE - low - 0.35, w - upperW - 0.4)}
      <Windows {...{ x, w, h: low, d, seed }} />
    </>
  );
}

/** Knihovna: vysoká okna s obloukem. */
function Library({ x, w, h, d, wall }) {
  const count = Math.round((w - 1.4) / 1.9);
  const gap = (w - 1.6 - count * 1.15) / (count - 1);
  const top = BASE - h;
  const arches = Array.from(
    { length: count },
    (_, i) =>
      `M${(x + 0.8 + i * (1.15 + gap)).toFixed(2)} ${BASE - 1.4}V${(top + 2.9).toFixed(2)}a.575 .575 0 0 1 1.150 0V${BASE - 1.4}Z`,
  );
  return (
    <>
      <Block {...{ x, w, h, d, wall }} />
      <Inset {...{ x, w, h, d }} fill="#4bab9f" />
      <path d={frontFace(x - 0.25, top + 1.15, w + 0.5, 0.4)} fill={ROOF} fillOpacity="0.75" />
      <path d={arches.filter((_, i) => i % 3 !== 1).join("")} {...DARK} />
      <path d={arches.filter((_, i) => i % 3 === 1).join("")} {...LIT} fillOpacity="0.62" />
      <path
        d={`M${x + 0.5} ${top + 5.2}h${w - 1}`}
        stroke="#ffffff"
        strokeOpacity="0.16"
        strokeWidth="0.16"
      />
      <path
        d={[0.14, 0.42, 0.7].map((a) => sidePatch(x + w, d, a, a + 0.17, top + 2.6, h - 4)).join("")}
        {...SIDE_DARK}
      />
    </>
  );
}

/** Prosklená věž. */
function Glass({ x, w, h, d }) {
  const top = BASE - h;
  const floors = Math.floor((h - 1) / 1.5);
  const lines = Array.from(
    { length: floors },
    (_, i) => `M${x} ${(top + 1 + i * 1.5).toFixed(2)}h${w}l${d} ${(d * SLOPE).toFixed(3)}`,
  ).join("");
  const posts = [1, 2, 3].map((i) => `M${x + (w * i) / 4} ${top + 1}V${BASE}`).join("");
  const pane = (col, row) => frontFace(x + (w * col) / 4 + 0.08, top + 2.42 + row * 1.5, w / 4 - 0.16, 1.34);
  return (
    <>
      <Block {...{ x, w, h, d }} wall="glass" />
      <Inset {...{ x, w, h, d }} />
      <path
        d={`M${x} ${top + h * 0.56}L${x + w} ${top + h * 0.2}V${top + h * 0.36}L${x} ${top + h * 0.72}Z`}
        fill="#ffffff"
        fillOpacity="0.09"
      />
      <path d={pane(1, 1) + pane(2, 1) + pane(0, 4) + pane(3, 5)} {...LIT} fillOpacity="0.5" />
      <path d={lines} fill="none" stroke="#0a559b" strokeOpacity="0.5" strokeWidth="0.16" />
      <path d={posts} stroke="#ffffff" strokeOpacity="0.14" strokeWidth="0.1" />
    </>
  );
}

/** Hvězdárna s kopulí. */
function Observatory({ x, w, h, d, seed, wall }) {
  const r = Math.min(w * 0.27, 2.3);
  return (
    <>
      <Block {...{ x, w, h, d, wall }} />
      <Inset {...{ x, w, h, d }} />
      <g transform={`translate(${x + w / 2 + d / 2} ${BASE - h - 0.6})`}>
        <path d={`M${-r} .2V-.5H${r}V.2A${r} .35 0 0 1 ${-r} .2Z`} fill="#2c86ba" />
        <path d={`M${-r} -.5A${r} ${r} 0 0 1 ${r} -.5A${r} .35 0 0 1 ${-r} -.5Z`} fill="url(#intro-dome)" />
        <path
          d={`M${r * 0.12} -.2Q${r * 0.2} ${-r * 0.8} ${-r * 0.1} ${-r - 0.48}L${r * 0.22} ${-r - 0.44}Q${r * 0.62} ${-r * 0.7} ${r * 0.5} -.24Z`}
          fill="#0a559b"
          fillOpacity="0.55"
        />
      </g>
      <Windows {...{ x, w, h, d, seed }} />
    </>
  );
}

/** Dům se sedlovou střechou a kulatým oknem ve štítu. */
function Gable({ x, w, h, d, seed, wall }) {
  const eave = h * 0.72;
  const top = BASE - eave;
  const peak = BASE - h - 0.6;
  const mid = x + w / 2;
  return (
    <>
      <path d={sideFace(x, BASE, w, eave, d)} fill="url(#intro-wall-side)" />
      <path
        d={`M${mid} ${peak}l${d} ${d * SLOPE}L${x + w + d + 0.35} ${top + d * SLOPE + 0.25}l${-d} ${-d * SLOPE}Z`}
        fill="#3c9cbd"
      />
      <path
        d={`M${x} ${BASE}V${top}L${mid} ${peak}L${x + w} ${top}V${BASE}Z`}
        fill={`url(#intro-wall-${wall})`}
      />
      <path
        d={`M${x - 0.35} ${top + 0.25}L${mid} ${peak}L${x + w + 0.35} ${top + 0.25}`}
        fill="none"
        stroke="#7cc4cf"
        strokeWidth="0.34"
        strokeLinejoin="round"
      />
      <circle cx={mid} cy={(top + peak) / 2 + 0.45} r="0.62" {...LIT} />
      <Windows x={x} w={w} h={eave + 0.7} d={d} seed={seed} floors={Math.floor(eave / 2.6)} />
    </>
  );
}

// Zblízka jsou vidět domy 3–8, proto je každý z nich jiný.
const KINDS = [
  Gable,
  Flat,
  Observatory,
  Steps,
  Library,
  Glass,
  Observatory,
  Flat,
  Gable,
  Steps,
  Library,
  Glass,
];

function Buildings() {
  return BUILDINGS.map(([x, w, h], i) => {
    const Kind = KINDS[i % KINDS.length];
    const d = 2.5 + (i % 3) * 0.45;
    return (
      <g key={x}>
        {/* stín na zemi */}
        <path
          d={`M${x + w - 0.2} ${BASE}l${d} ${(d * SLOPE).toFixed(3)}h2.2l${-d} ${(-d * SLOPE).toFixed(3)}Z`}
          fill="#012f5c"
          fillOpacity="0.22"
        />
        <Kind x={x} w={w} h={h} d={d} seed={i} wall={i % 2 ? "b" : "a"} />
      </g>
    );
  });
}

/* ---------- zeleň mezi domy a chodníkem ---------- */
const GREEN_BASE = ROAD_Y - 1.6; // patu zakryje zadní hrana chodníku
const POPLARS = [
  [-81.5, 1],
  [-54, 1.15],
  [-51.9, 0.85],
  [-24.6, 1.1],
  [-4, 1],
  [15, 1.1],
];
const CONIFERS = [
  [-71.8, 1],
  [-42.3, 1.1],
  [-34.2, 0.9],
  [-14.8, 1.05],
  [4, 0.9],
];
const HEDGES = [
  [-79, 5],
  [-66, 4],
  [-49, 5.5],
  [-39.5, 4],
  [-31, 5],
  [-20, 4],
  [-1, 4.5],
  [8, 4],
];

function Greens() {
  return (
    <>
      {POPLARS.map(([x, s]) => (
        <g key={x} transform={`translate(${x} ${GREEN_BASE}) scale(${s})`}>
          <path d="M-.14 0V-1.500H.16V0Z" fill="#0b5a9f" />
          <path
            d="M0 -7.4C1.300 -5.8 1.450 -2.6 .85 -1.200Q0 -.6 -.85 -1.200C-1.450 -2.6 -1.300 -5.8 0 -7.4Z"
            fill="url(#intro-leaf-far)"
          />
          <path
            d="M0 -7.4C1.300 -5.8 1.450 -2.6 .85 -1.200Q.5 -.95 .2 -.9C.85 -3 .8 -5.4 0 -7.4Z"
            fill="#0b5a9f"
            fillOpacity="0.3"
          />
        </g>
      ))}
      {CONIFERS.map(([x, s]) => (
        <g key={x} transform={`translate(${x} ${GREEN_BASE}) scale(${s})`}>
          <path d="M-.14 0V-1H.16V0Z" fill="#0b5a9f" />
          <path
            d="M0 -3.200L1.700 -.7Q0 -.2 -1.700 -.7ZM0 -4.7L1.350 -2.300Q0 -1.850 -1.350 -2.300ZM0 -6L.95 -3.900Q0 -3.500 -.95 -3.900Z"
            fill="#3aa6a6"
          />
          <path
            d="M0 -3.200L1.700 -.7Q1 -.47 .3 -.42ZM0 -4.7L1.350 -2.300Q.8 -2.100 .25 -2.060ZM0 -6L.95 -3.900Q.6 -3.700 .2 -3.680Z"
            fill="#1c7ba4"
          />
        </g>
      ))}
      {HEDGES.map(([x, w]) => (
        <g key={x}>
          {[0, 1, 2, 3].map((i) => (
            <circle
              key={i}
              cx={x + (w * (i + 0.5)) / 4}
              cy={GREEN_BASE - 0.5 - (i % 2) * 0.25}
              r={w / 6 + (i % 2) * 0.15}
              fill="url(#intro-leaf-far)"
            />
          ))}
          {[0.2, 0.5, 0.85].map((at) => (
            <circle key={at} cx={x + w * at} cy={GREEN_BASE - 0.75 - at * 0.3} r="0.13" fill="#d8ffe3" />
          ))}
        </g>
      ))}
    </>
  );
}

/* ---------- popředí: chodník, stromy, lampy ---------- */
function Tree({ x, big }) {
  const y = ROAD_Y - 1.15;
  return (
    <g transform={`translate(${x} ${y}) scale(${big ? 1.12 : 1})`}>
      <ellipse cx="0.9" cy="-0.05" rx="2.3" ry="0.42" fill="#012f5c" fillOpacity="0.38" />
      <path d="M-.24 .05L-.16 -3H.18L.26 .05Z" fill="#2592b8" />
      <path d="M.04 .05V-3H.18L.26 .05Z" fill="#0257a5" />
      <circle cx="0.95" cy="-3.5" r="1.45" fill="url(#intro-leaf-dark)" />
      <circle cx="-0.9" cy="-3.7" r="1.35" fill="url(#intro-leaf)" />
      <circle cx="0.05" cy="-4.9" r="1.75" fill="url(#intro-leaf)" />
    </g>
  );
}

function Lamp({ x }) {
  return (
    <g transform={`translate(${x} ${ROAD_Y - 1.2})`}>
      <ellipse cx="0.35" rx="0.8" ry="0.17" fill="#012f5c" fillOpacity="0.4" />
      <path
        d="M0 0V-6.6q0-.8 .8-.8h.7"
        fill="none"
        stroke="#023e77"
        strokeWidth="0.26"
        strokeLinecap="round"
      />
      <path d="M-.07 0V-6.6" stroke="#6dd4b1" strokeOpacity="0.8" strokeWidth="0.08" />
      <circle cx="1.75" cy="-7.1" r="1.5" fill="url(#intro-lamp)" />
      <path d="M1.2 -7.45h1.1l.25 .3h-1.600Z" fill="#023e77" />
      <path d="M1.1 -7.15h1.35v.16h-1.35Z" fill="#d8ffe3" />
    </g>
  );
}

function Foreground() {
  const width = GROUND_END + 90;
  const slab = [-90, ROAD_Y, width, 0, 3.4];
  return (
    <>
      {/* deska miniaturního světa: horní plocha, obrubník, čelní hrana a pravý bok */}
      <path d={topFace(...slab)} fill="url(#intro-ground)" />
      <path
        d={`M-90 ${ROAD_Y - 1.02}H${GROUND_END + 1.95}`}
        stroke="#ffffff"
        strokeOpacity="0.3"
        strokeWidth="0.09"
      />
      <path
        d={`M-90 ${ROAD_Y - 0.86}H${GROUND_END + 1.64}`}
        stroke="#012f5c"
        strokeOpacity="0.35"
        strokeWidth="0.24"
      />
      <path d={frontFace(-90, ROAD_Y + 1.5, width, 1.5)} fill="url(#intro-slab)" />
      <path d={sidePatch(GROUND_END, 3.4, 0, 1, ROAD_Y, 1.5)} fill="#01366a" />
      {TREES.map((x, i) => (
        <Tree key={x} x={x} big={i % 2 === 0} />
      ))}
      {[-70, -47, -29, -9.5, 21].map((x) => (
        <Lamp key={x} x={x} />
      ))}
    </>
  );
}

/*
 * pan / travel: čím dál vrstva je, tím víc následuje kameru, a tedy tím pomaleji ubíhá.
 * drift = plynutí v jednotkách za sekundu, sway = pohupování ve větru kolem paty (y).
 * detail = [x, šířka] výřezu, který je vidět zblízka a na jemných displejích dostane ostřejší bitmapu.
 */
export const CITY_LAYERS = [
  { box: [-94, 73, 124, 10], pan: 0.88, travel: 0.2, drift: 0.22, Art: Clouds },
  { box: [-94, 75, 124, 21.5], pan: 0.8, travel: 0.16, Art: Horizon },
  { box: [-90, 77, 120, 19.5], pan: 0.55, travel: 0.07, detail: [-72, 64], Art: Buildings },
  { box: [-90, 86, 120, 10], pan: 0.4, travel: 0.035, sway: GREEN_BASE, detail: [-72, 64], Art: Greens },
  { box: [-90, 87, 126, 12], pan: 0.25, travel: 0, detail: [-68, 60], Art: Foreground },
];

export function SceneryDefs() {
  return (
    <>
      {[
        ["intro-wall-a", "#2c86c1", "#146eb3"],
        ["intro-wall-b", "#227cba", "#0e65ac"],
        ["intro-wall-glass", "#3f9fc6", "#1b7bb8"],
        ["intro-dome", "#8ed8cf", "#3f9fc0"],
        ["intro-wall-side", "#0c5ba2", "#054a8c"],
        ["intro-window-lit", "#a5ecc4", "#6dd4b1"],
        ["intro-slab", "#024a8e", "#013565"],
        ["intro-ground", "#2592b8", "#1a80b4"],
      ].map(([id, from, to]) => (
        <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      ))}
      {[
        ["intro-leaf", "#b4fbc8", "#6dd4b1", "#2f9aa8"],
        ["intro-leaf-dark", "#7fdcb4", "#49b3b4", "#1f7ea6"],
        ["intro-leaf-far", "#6fcbb2", "#43aaae", "#1f7ea6"],
      ].map(([id, light, mid, shade]) => (
        <radialGradient key={id} id={id} cx="0.34" cy="0.28" r="0.78">
          <stop offset="0" stopColor={light} />
          <stop offset="0.45" stopColor={mid} />
          <stop offset="1" stopColor={shade} />
        </radialGradient>
      ))}
      <radialGradient id="intro-lamp">
        <stop offset="0" stopColor="#d8ffe3" stopOpacity="0.75" />
        <stop offset="1" stopColor="#91f5ad" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="intro-pole" x1="-0.25" y1="0" x2="0.25" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.45" stopColor="#e9f7f8" />
        <stop offset="1" stopColor="#6fb4cf" />
      </linearGradient>
      <radialGradient id="intro-disc" cx="0.34" cy="0.28" r="0.85">
        <stop offset="0" stopColor="#c6ffd6" />
        <stop offset="0.5" stopColor="#91f5ad" />
        <stop offset="1" stopColor="#6dd4b1" />
      </radialGradient>
    </>
  );
}

/** Označník zastávky; stojí na chodníku za silnicí, proto je pata o kousek výš. */
export const SIGN_BOX = [-3.2, -14.4, 6.6, 14.8];
export function Sign() {
  return (
    <g transform="translate(0 -1.1)">
      <ellipse cx="0.7" cy="0" rx="1.7" ry="0.34" fill="#012f5c" fillOpacity="0.45" />
      <ellipse cx="0.05" cy="-0.05" rx="0.85" ry="0.3" fill="#6fb4cf" />
      <ellipse cx="0" cy="-0.16" rx="0.85" ry="0.3" fill="#ffffff" />
      <rect x="-0.23" y="-9.4" width="0.46" height="9.3" fill="url(#intro-pole)" />
      {/* jízdní řád jako tenká skříňka */}
      <path d={sideFace(-1.3, -5.7, 2.6, 2, 0.5)} fill="#5aa6c6" />
      <path d={topFace(-1.3, -5.7, 2.6, 2, 0.5)} fill="#ffffff" />
      <rect x="-1.3" y="-7.7" width="2.6" height="2" rx="0.12" fill="#f3fbfb" />
      <path d="M-0.85 -7.1H0.85M-0.85 -6.4H0.35" stroke="#2592b8" strokeWidth="0.26" strokeLinecap="round" />
      {/* terč s tloušťkou */}
      <path d="M-1.03 -12.350L-.53 -12.612A2.2 2.2 0 1 1 1.532 -8.725L1.03 -8.463Z" fill="#2f8fb4" />
      <circle cx="0.5" cy="-10.66" r="2.2" fill="#3f9fbe" />
      <circle cy="-10.4" r="2.2" fill="#ffffff" />
      <circle cy="-10.4" r="1.8" fill="url(#intro-disc)" />
      <rect x="-1" y="-11.4" width="2" height="1.7" rx="0.4" fill="#0257a5" />
      <rect x="-0.7" y="-11.1" width="1.4" height="0.6" rx="0.15" fill="#c6ffd6" />
      <circle cx="-0.5" cy="-9.6" r="0.25" fill="#0257a5" />
      <circle cx="0.5" cy="-9.6" r="0.25" fill="#0257a5" />
      <path
        d="M-1.45 -11.35A1.75 1.75 0 0 1 -.35 -12.12"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.85"
        strokeWidth="0.18"
        strokeLinecap="round"
      />
    </g>
  );
}
