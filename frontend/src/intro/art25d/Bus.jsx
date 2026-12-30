import { AXLE_MID, BUS, Layer } from "../IntroBus";
import { frontFace, sideFace, topFace } from "./projection";

/*
 * Stejný elektrobus v tříčtvrtečním pohledu. Bližší bok leží v rovině původní kresby
 * (kola tedy stojí na zemi přesně jako dřív), hloubka karoserie vede o DEPTH doprava nahoru.
 */
export { AXLE_MID, BUS };

const DX = 42;
const DY = -22;
const n = (value) => +value.toFixed(2);
/** Bod na přídi: bod bočního profilu posunutý do hloubky t (0 = bližší hrana, 1 = vzdálenější). */
const nose = (x, y, t) => `${n(x + DX * t)} ${n(y + DY * t)}`;
/** Čtyřúhelník na přídi mezi dvěma body profilu a hloubkami t1..t2. */
const nosePanel = ([x1, y1], [x2, y2], t1, t2) =>
  `M${nose(x1, y1, t1)}L${nose(x1, y1, t2)}L${nose(x2, y2, t2)}L${nose(x2, y2, t1)}Z`;

const BODY =
  "M30 -148H342C368 -148 381 -140 387 -118L395 -74Q398 -63 398 -52V-34Q398 -19 383 -19H19Q4 -19 4 -34V-122Q4 -148 30 -148Z";
// Obrys přídě a střechy: profil boku protažený do hloubky.
const HULL =
  "M15.2 -144.900L57.2 -166.900Q63 -170 72 -170H384C410 -170 423 -162 429 -140L437 -96Q440 -85 440 -74V-56Q440 -47 433.6 -42.800L391.6 -20.800L300 -60Z";
const ROOF =
  "M15.2 -144.900L57.2 -166.900Q63 -170 72 -170H384Q400 -170 410 -166.500L368 -144.500Q358 -148 342 -148H30Q21 -148 15.2 -144.900Z";
const WINDSHIELD =
  "M351 -130H358C370 -130 374 -126 377 -114L386 -78Q387 -72 381 -72H351Q346 -72 346 -77V-125Q346 -130 351 -130Z";

const WINDOWS = [
  [16, 50],
  [72, 68],
  [206, 58],
  [270, 34],
];
const windowPath = ([x, w]) =>
  `M${x + 7} -130h${w - 14}a7 7 0 0 1 7 7v40a7 7 0 0 1 -7 7h${14 - w}a7 7 0 0 1 -7 -7v-40a7 7 0 0 1 7 -7Z`;
const SHELL = BODY + WINDOWS.map(windowPath).join("");

const PASSENGERS = [
  [42, -98, 8.5, "teal"],
  [96, -101, 9, "white"],
  [120, -95, 8, "green"],
  [226, -99, 8.5, "green"],
  [248, -96, 8, "white"],
];
const TONES = {
  teal: ["#a5ecd3", "#6dd4b1", "#3fa39b"],
  green: ["#d0ffdd", "#91f5ad", "#5cc79f"],
  white: ["#ffffff", "#f2fafa", "#b5d9e2"],
};

export function BusDefs() {
  const vertical = { x1: 0, y1: 0, x2: 0, y2: 1 };
  const horizontal = { x1: 0, y1: 0, x2: 1, y2: 0 };
  const linear = [
    [
      "intro-body",
      vertical,
      [
        [0, "#ffffff"],
        [0.5, "#fbfeff"],
        [0.78, "#e6f3f5"],
        [1, "#b9dbe4"],
      ],
    ],
    [
      "intro-roof",
      horizontal,
      [
        [0, "#d9f1f2"],
        [0.35, "#ffffff"],
        [0.85, "#f3fbfb"],
        [1, "#d3eaef"],
      ],
    ],
    [
      "intro-nose",
      vertical,
      [
        [0, "#f3fbfb"],
        [0.3, "#cfe6ec"],
        [1, "#94c0d1"],
      ],
    ],
    [
      "intro-glass",
      { x1: 0, y1: 0, x2: 0.35, y2: 1 },
      [
        [0, "#5cc3c2"],
        [0.5, "#2592b8"],
        [1, "#0257a5"],
      ],
    ],
    [
      "intro-nose-glass",
      { x1: 0, y1: 0, x2: 0.5, y2: 1 },
      [
        [0, "#3aa3b8"],
        [0.5, "#1577ad"],
        [1, "#024a8e"],
      ],
    ],
    [
      "intro-shine",
      { x1: 0, y1: 0, x2: 0, y2: 1 },
      [
        [0, "#ffffff", 0.5],
        [1, "#ffffff", 0.04],
      ],
    ],
    [
      "intro-round",
      horizontal,
      [
        [0, "#0257a5", 0.28],
        [0.045, "#0257a5", 0],
        [0.9, "#0257a5", 0],
        [0.965, "#ffffff", 0.35],
        [1, "#0257a5", 0.16],
      ],
    ],
    [
      "intro-skirt",
      vertical,
      [
        [0, "#84e6c0"],
        [0.4, "#6dd4b1"],
        [1, "#36968f"],
      ],
    ],
    [
      "intro-skirt-nose",
      vertical,
      [
        [0, "#5cc0a5"],
        [1, "#2d8587"],
      ],
    ],
    [
      "intro-arch",
      vertical,
      [
        [0, "#011f3d"],
        [1, "#023e77"],
      ],
    ],
    [
      "intro-pod",
      vertical,
      [
        [0, "#7be0bd"],
        [1, "#4fb79c"],
      ],
    ],
    [
      "intro-beam",
      horizontal,
      [
        [0, "#ffffff", 0.6],
        [0.3, "#91f5ad", 0.26],
        [1, "#91f5ad", 0],
      ],
    ],
  ];
  const radial = [
    [
      "intro-spark",
      {},
      [
        [0, "#ffffff", 0.95],
        [0.25, "#91f5ad", 0.7],
        [1, "#91f5ad", 0],
      ],
    ],
    [
      "intro-shadow",
      {},
      [
        [0, "#011f3d", 0.62],
        [0.62, "#011f3d", 0.42],
        [1, "#011f3d", 0],
      ],
    ],
    [
      "intro-contact",
      {},
      [
        [0, "#000d1c", 0.85],
        [0.5, "#000d1c", 0.5],
        [1, "#000d1c", 0],
      ],
    ],
    [
      "intro-pool",
      {},
      [
        [0, "#d8ffe3", 0.5],
        [1, "#91f5ad", 0],
      ],
    ],
    [
      "intro-tyre",
      { cx: 0.36, cy: 0.3, r: 0.8 },
      [
        [0, "#4a4f55"],
        [0.45, "#26292c"],
        [1, "#0d0e0f"],
      ],
    ],
    [
      "intro-rim",
      {},
      [
        [0, "#ffffff"],
        [0.72, "#f1f9fa"],
        [0.9, "#c4dde5"],
        [1, "#8fb6c6"],
      ],
    ],
    [
      "intro-rim-light",
      { cx: 0.32, cy: 0.26, r: 0.85 },
      [
        [0, "#ffffff", 0.55],
        [0.4, "#ffffff", 0],
        [0.62, "#012f5c", 0],
        [1, "#012f5c", 0.5],
      ],
    ],
    [
      "intro-bulb-off",
      { cx: 0.34, cy: 0.28, r: 0.8 },
      [
        [0, "#ffffff"],
        [0.6, "#d5ecf0"],
        [1, "#8fbfd0"],
      ],
    ],
    [
      "intro-bulb-on",
      { cx: 0.36, cy: 0.3, r: 0.8 },
      [
        [0, "#ffffff"],
        [0.35, "#c6ffd6"],
        [1, "#6fe594"],
      ],
    ],
    ...Object.entries(TONES).map(([name, [a, b, c]]) => [
      `intro-skin-${name}`,
      { cx: 0.35, cy: 0.28, r: 0.85 },
      [
        [0, a],
        [0.5, b],
        [1, c],
      ],
    ]),
  ];
  const stops = (list) =>
    list.map(([offset, color, opacity = 1]) => (
      <stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
    ));
  return (
    <>
      {linear.map(([id, direction, list]) => (
        <linearGradient key={id} id={id} {...direction}>
          {stops(list)}
        </linearGradient>
      ))}
      {radial.map(([id, shape, list]) => (
        <radialGradient key={id} id={id} {...shape}>
          {stops(list)}
        </radialGradient>
      ))}
      <clipPath id="intro-body-clip">
        <path d={BODY} />
      </clipPath>
      <clipPath id="intro-window-clip">
        <path d={WINDOWS.map(windowPath).join("")} />
      </clipPath>
      <clipPath id="intro-hull-clip">
        <path d={HULL} />
      </clipPath>
    </>
  );
}

/** Kvádr na střeše. */
function RoofBox({ x, y, width, height, depth, front, side, top }) {
  const box = [x, y, width, height, depth];
  return (
    <>
      <path
        d={`M${x - 2} ${y + 1}h${width + 3}l${depth} ${depth * -0.524}h5l${-depth} ${depth * 0.524 + 2}h${-width - 6}Z`}
        fill="#0257a5"
        fillOpacity="0.2"
      />
      <path d={sideFace(...box)} fill={side} />
      <path d={topFace(...box)} fill={top} />
      <path d={frontFace(...box)} fill={front} />
      <path d={`M${x} ${y - height}h${width}`} stroke="#ffffff" strokeOpacity="0.8" strokeWidth="1.2" />
    </>
  );
}

function Roof() {
  return (
    <>
      <path d={HULL} fill="url(#intro-nose)" />
      <path d={ROOF} fill="url(#intro-roof)" />
      {/* podélný prolis a hrana mezi střechou a bokem */}
      <path d="M46 -158.500H372" stroke="#0257a5" strokeOpacity="0.1" strokeWidth="2" />
      <RoofBox
        x={68}
        y={-153}
        width={100}
        height={13}
        depth={22}
        front="url(#intro-pod)"
        side="#2f8f97"
        top="#d0ffdd"
      />
      <path d="M80 -161H112M80 -157H112" stroke="#2592b8" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M100 -171.500h52M94 -168.500h52" stroke="#4fb79c" strokeWidth="1.4" strokeLinecap="round" />
      <RoofBox
        x={206}
        y={-153}
        width={58}
        height={9}
        depth={20}
        front="#cfe6ec"
        side="#8fbfd0"
        top="#ffffff"
      />
      {/* patice žárovky */}
      <ellipse cx="329" cy="-157" rx="13" ry="4" fill="#0257a5" fillOpacity="0.22" />
      <path d="M320 -168V-159A7 2.6 0 0 0 334 -159V-168Z" fill="#023e77" />
      <path d="M322.5 -167V-158.5" stroke="#2592b8" strokeWidth="1.6" />
      <circle cx="327" cy="-177" r="10.5" fill="url(#intro-bulb-off)" />
    </>
  );
}

/** Příď: čelní sklo, tabule, světlomety a nárazník; vše leží na ploše protažené do hloubky. */
function Nose() {
  return (
    <g clipPath="url(#intro-hull-clip)">
      {/* tabule nad sklem */}
      <path
        d={nosePanel([379.5, -137], [384.8, -126], 0.14, 0.9)}
        fill="#023e77"
        stroke="#023e77"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d={`M${nose(382.4, -131.5, 0.3)}L${nose(382.4, -131.5, 0.74)}`}
        stroke="#91f5ad"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="5 5"
      />
      {/* čelní sklo s odrazem oblohy a siluetou domů */}
      <path
        d={nosePanel([387, -118], [394.8, -75], 0.09, 0.95)}
        fill="#023e77"
        stroke="#023e77"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d={nosePanel([387.4, -116.5], [394.5, -76.5], 0.12, 0.92)}
        fill="url(#intro-nose-glass)"
        stroke="url(#intro-nose-glass)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d={nosePanel([387.4, -116.5], [394.5, -76.5], 0.2, 0.38)} fill="#ffffff" fillOpacity="0.3" />
      <path d={nosePanel([387.4, -116.5], [394.5, -76.5], 0.46, 0.54)} fill="#ffffff" fillOpacity="0.2" />
      <path
        d={`M${nose(395, -75, 0.24)}L${nose(391, -96, 0.46)}M${nose(395, -75, 0.6)}L${nose(391, -96, 0.82)}`}
        stroke="#012f5c"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* maska, světlomety a spodní lem navazující na bok */}
      <path d={nosePanel([397, -61], [398, -54], 0.3, 0.74)} fill="#0257a5" fillOpacity="0.85" />
      <path d={`M${nose(397.5, -66, 0)}L${nose(397.5, -66, 1)}`} stroke="#91f5ad" strokeWidth="4" />
      <path d={nosePanel([398, -33], [398, -16], 0, 1.05)} fill="url(#intro-skirt-nose)" />
      <path d={`M${nose(398, -33, 0)}L${nose(398, -33, 1.05)}`} stroke="#91f5ad" strokeWidth="2.5" />
      <path
        d={`M${nose(398, -25, 0.12)}L${nose(398, -25, 0.88)}`}
        stroke="#023e77"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <g>
        <path
          d={nosePanel([398, -51], [398, -39], 0.74, 0.96)}
          fill="#ffffff"
          stroke="#49b3b4"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <circle cx={398 + DX * 0.85} cy={-45 + DY * 0.85} r="2.8" fill="#91f5ad" />
      </g>
    </g>
  );
}

function Door({ x, width }) {
  const leaf = width / 2 - 2;
  return (
    <g>
      <rect x={x - 1.5} y="-133.5" width={width + 3} height="109" rx="7" fill="#0257a5" fillOpacity="0.16" />
      <rect x={x} y="-132" width={width} height="106" rx="6" fill="#023e77" />
      {[x + 1.5, x + width / 2 + 0.5].map((leafX) => (
        <g key={leafX}>
          <rect x={leafX} y="-129" width={leaf} height="100" rx="4" fill="url(#intro-glass)" />
          <path
            d={`M${leafX} -92L${leafX + leaf} -120V-98L${leafX} -70Z`}
            fill="url(#intro-shine)"
            opacity="0.6"
          />
          {/* hloubka rámu: tmavá horní hrana, světlý práh */}
          <path
            d={`M${leafX + 3} -128H${leafX + leaf - 3}`}
            stroke="#011f3d"
            strokeOpacity="0.45"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d={`M${leafX + 3} -30H${leafX + leaf - 3}`}
            stroke="#7fdcd0"
            strokeOpacity="0.7"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>
      ))}
      <path
        d={`M${x + width / 2 - 3} -83V-57M${x + width / 2 + 5} -83V-57`}
        stroke="#012f5c"
        strokeOpacity="0.5"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d={`M${x + width / 2 - 4} -84V-58M${x + width / 2 + 4} -84V-58`}
        stroke="#91f5ad"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </g>
  );
}

/** Otáčí se jen střed kola. Světlo na něm je ve zvláštní nehybné vrstvě, aby se nestáčelo s ním. */
function Wheel({ cx }) {
  return (
    <Layer box={[cx - 22, -47, 44, 44]} className="js-wheel">
      <g transform={`translate(${cx} -25)`}>
        <circle r="16.5" fill="url(#intro-rim)" />
        <circle r="14.4" fill="#7fa9bb" />
        <circle r="13.8" fill="#e8f4f6" />
        {[0, 72, 144, 216, 288].map((angle) => (
          <g key={angle} transform={`rotate(${angle})`}>
            <path d="M-2.6 -5.5L-4.6 -13A14 14 0 0 1 4.6 -13L2.6 -5.5Z" fill="#023e77" />
            <path d="M-1.9 -6.500L-3.6 -12.300A13 13 0 0 1 3.6 -12.300L1.9 -6.500Z" fill="#0b66ad" />
            <circle cx="0" cy="7.4" r="1" fill="#6fa3b8" />
          </g>
        ))}
        <circle r="5.8" fill="#5cc79f" />
        <circle r="4.8" fill="#91f5ad" />
        <circle r="2" fill="#0257a5" />
        {/* ventilek: díky němu je otáčení čitelné */}
        <circle cx="0" cy="18.6" r="1.6" fill="#91f5ad" />
      </g>
    </Layer>
  );
}

export default function IntroBus() {
  const axles = [BUS.rearAxle, BUS.frontAxle];
  return (
    <>
      <Layer box={[-200, -130, 200, 100]} className="js-streaks">
        <path
          d="M-30 -120H-130M-22 -84H-190M-34 -48H-110"
          stroke="#ffffff"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </Layer>
      {/* stín pod vozem sahá do hloubky a pod každým kolem je nejtmavší */}
      <Layer box={[-20, -34, 500, 46]}>
        <ellipse cx="226" cy="-9" rx="236" ry="15" fill="url(#intro-shadow)" />
        {axles.map((cx) => (
          <ellipse key={cx} cx={cx + 5} cy="-0.5" rx="35" ry="5" fill="url(#intro-contact)" />
        ))}
      </Layer>
      <Layer box={[395, -140, 350, 150]} className="js-beam">
        <path d="M437 -66L740 -128V6L400 -32Z" fill="url(#intro-beam)" />
        <ellipse cx="560" cy="-7" rx="120" ry="9" fill="url(#intro-pool)" />
      </Layer>

      <div className="intro-body js-body">
        <Layer box={[283, -221, 88, 88]} className="js-spark">
          <circle cx="327" cy="-177" r="42" fill="url(#intro-spark)" />
        </Layer>
        <Layer box={[0, -192, 446, 176]}>
          <Roof />
          <Nose />
          {/* interiér za okny: sklo, sedadla a hloubka okenních rámů */}
          {WINDOWS.map(([x, width]) => (
            <g key={x}>
              <rect x={x} y="-130" width={width} height="54" rx="7" fill="url(#intro-glass)" />
              <path
                d={`M${x + 4} -121H${x + width - 4}`}
                stroke="#d8ffe3"
                strokeOpacity="0.45"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>
          ))}
          <g fill="#023e77" fillOpacity="0.55">
            {[22, 78, 106, 212, 236, 280].map((x) => (
              <path
                key={x}
                d={`M${x} -72V-88Q${x} -93 ${x + 5} -93H${x + 9}Q${x + 14} -93 ${x + 14} -88V-72Z`}
              />
            ))}
          </g>
        </Layer>
        <Layer box={[10, -120, 260, 52]} className="js-passengers">
          {PASSENGERS.map(([x, y, r, tone]) => (
            <g key={x} fill={`url(#intro-skin-${tone})`}>
              <path
                d={`M${x - r * 1.6} -70V${y + r * 2.2}Q${x - r * 1.6} ${y + r * 1.15} ${x} ${y + r * 1.15}T${x + r * 1.6} ${y + r * 2.2}V-70Z`}
              />
              <ellipse
                cx={x + 1}
                cy={y + r * 1.12}
                rx={r * 0.7}
                ry={r * 0.24}
                fill="#023e77"
                fillOpacity="0.28"
              />
              <circle cx={x} cy={y} r={r} />
            </g>
          ))}
        </Layer>
        <Layer box={[0, -180, 446, 164]}>
          <path d={SHELL} fillRule="evenodd" fill="url(#intro-body)" />
          <g clipPath="url(#intro-body-clip)">
            <path d="M0 -141H400" stroke="#d5ecf0" strokeWidth="3" />
            {/* měkký stín pod okny a nad lemem = zaoblení boku */}
            <path d="M8 -73.500H308" stroke="#0257a5" strokeOpacity="0.13" strokeWidth="4" />
            <rect x="0" y="-46" width="400" height="14" fill="#0257a5" fillOpacity="0.06" />
            <rect x="0" y="-31" width="400" height="14" fill="url(#intro-skirt)" />
            <rect x="0" y="-33" width="400" height="2.5" fill="#91f5ad" />
            {/* spáry panelů (tmavá linka a světlá hrana) a servisní dvířka */}
            <path
              d="M145 -60V-33M202 -60V-33M264 -60V-33"
              stroke="#0257a5"
              strokeOpacity="0.2"
              strokeWidth="1.5"
            />
            <path d="M146.3 -60V-33M203.3 -60V-33M265.3 -60V-33" stroke="#ffffff" strokeWidth="1.1" />
            <rect
              x="15"
              y="-56"
              width="34"
              height="19"
              rx="4"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.6"
            />
            <rect
              x="14"
              y="-57"
              width="34"
              height="19"
              rx="4"
              fill="#0257a5"
              fillOpacity="0.05"
              stroke="#0257a5"
              strokeOpacity="0.32"
              strokeWidth="1.6"
            />
            <path d="M33 -55L26 -46.500H31L29 -40L36.5 -49H31.500Z" fill="#0070bb" />
          </g>
          {/* tenká hrana karoserie kolem oken: vlevo a nahoře ve stínu, dole osvětlená */}
          {WINDOWS.map(([x, width]) => (
            <g key={x} fill="none" strokeWidth="2.4" strokeLinecap="round">
              <path
                d={`M${x + 1.2} -83V-123Q${x + 1.2} -128.8 ${x + 7} -128.800H${x + width - 7}`}
                stroke="#012f5c"
                strokeOpacity="0.5"
              />
              <path
                d={`M${x + 7} -77.200H${x + width - 7}Q${x + width - 1.2} -77.2 ${x + width - 1.2} -83`}
                stroke="#ffffff"
                strokeOpacity="0.75"
              />
            </g>
          ))}
          {/* odrazy: odlesk oblohy a silueta protějších domů */}
          <g clipPath="url(#intro-window-clip)">
            <path
              d="M0 -76V-88H24V-97H40V-84H78V-101H92V-90H118V-96H140V-82H206V-94H222V-86H244V-103H258V-88H310V-76Z"
              fill="#ffffff"
              fillOpacity="0.09"
            />
            <path
              d="M28 -70L64 -134H82L46 -70ZM88 -70L124 -134H134L98 -70ZM214 -70L250 -134H270L234 -70ZM276 -70L312 -134H318L282 -70Z"
              fill="url(#intro-shine)"
            />
          </g>

          <Door x={148} width={50} />

          {/* kabina s řidičem */}
          <path d={WINDSHIELD} fill="url(#intro-glass)" />
          <ellipse cx="357.5" cy="-90.5" rx="6" ry="2" fill="#023e77" fillOpacity="0.3" />
          <path d="M347 -72V-82Q347 -90 356 -90T366 -80V-72Z" fill="url(#intro-skin-white)" />
          <circle cx="357" cy="-99" r="8" fill="url(#intro-skin-white)" />
          <path d="M371 -72L375 -87" stroke="#023e77" strokeWidth="3" strokeLinecap="round" />
          <path d="M354 -72L369 -129L375 -119L363 -72Z" fill="url(#intro-shine)" />
          <path
            d="M347.3 -78V-124Q347.3 -128.8 352 -128.800H358"
            fill="none"
            stroke="#012f5c"
            strokeOpacity="0.5"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <Door x={310} width={31} />

          {/* linka se zastávkami na boku */}
          <path
            d="M16 -67H140M204 -67H304"
            stroke="#0257a5"
            strokeOpacity="0.18"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path d="M16 -68H140M204 -68H304" stroke="#91f5ad" strokeWidth="4.5" strokeLinecap="round" />
          {[30, 78, 126, 218, 290].map((x) => (
            <circle key={x} cx={x} cy="-68" r="4" fill="#ffffff" stroke="#0070bb" strokeWidth="2.2" />
          ))}

          {/* oficiální znak beze změny, jen zmenšený */}
          <image href="/brand/crest.svg" x="222" y="-59" width="21" height="23" />

          {/* směrová tabule */}
          <rect x="206" y="-146" width="92" height="13" rx="4" fill="#023e77" />
          <path
            d="M210 -145H294"
            stroke="#ffffff"
            strokeOpacity="0.25"
            strokeWidth="1"
            strokeLinecap="round"
          />
          <text
            x="252"
            y="-136"
            textAnchor="middle"
            fontFamily="Dosis, sans-serif"
            fontSize="10.5"
            fontWeight="700"
            letterSpacing="1.6"
            fill="#91f5ad"
          >
            KAMPUS
          </text>

          {/* zaoblení boku na koncích a světlá hrana, kde se bok láme do střechy a přídě */}
          <path d={SHELL} fillRule="evenodd" fill="url(#intro-round)" />
          <path
            d="M14 -145Q20 -147.5 30 -147.500H342C367 -147.5 380 -139.5 386.3 -118L394.4 -74Q397.3 -63 397.3 -52V-36"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.8"
          />

          {/* bližší světlomet, zadní světlo a zrcátko */}
          <rect
            x="381"
            y="-49"
            width="17"
            height="17"
            rx="6"
            fill="#ffffff"
            stroke="#49b3b4"
            strokeWidth="2"
          />
          <circle cx="390" cy="-40.5" r="3.8" fill="#91f5ad" />
          <circle cx="388.8" cy="-41.8" r="1.2" fill="#ffffff" />
          <rect x="4" y="-62" width="6" height="22" rx="3" fill="#2592b8" />
          <path
            d="M377 -130Q396 -133 399 -119"
            fill="none"
            stroke="#023e77"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path d="M397 -120L403 -123Q407 -123 407 -119V-100Q407 -97 404 -95.500L399 -93Z" fill="#012f5c" />
          <rect x="392" y="-120" width="10.5" height="27" rx="4.5" fill="#0b5499" />
          <path
            d="M395 -116V-101"
            stroke="#ffffff"
            strokeOpacity="0.45"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </Layer>
        <Layer box={[315, -189, 24, 24]} className="js-bulb">
          <circle cx="327" cy="-177" r="10.5" fill="url(#intro-bulb-on)" />
          <path
            d="M321.5 -181A7 7 0 0 1 327 -184"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </Layer>
      </div>

      {/* podběhy a pneumatiky; za čelem pneumatiky je vidět její šířka */}
      <Layer box={[52, -64, 292, 66]}>
        {axles.map((cx) => (
          <g key={cx} transform={`translate(${cx} -25)`}>
            <path d="M-34.5 6V0A34.5 34.5 0 0 1 34.5 0V6Z" fill="#ffffff" fillOpacity="0.75" />
            <path d="M-33 6V0A33 33 0 0 1 33 0V6Z" fill="url(#intro-arch)" />
            <circle cx="6.5" cy="-3.4" r="25" fill="#050607" />
            <circle cx="3.2" cy="-1.7" r="25" fill="#111315" />
            <circle r="25" fill="url(#intro-tyre)" />
            <circle r="23.3" fill="none" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="1" />
            <circle r="18" fill="#0a0b0c" />
          </g>
        ))}
      </Layer>
      {axles.map((cx) => (
        <Wheel key={cx} cx={cx} />
      ))}
      <Layer box={[52, -64, 292, 66]}>
        {/* nehybné světlo a stín na kolech */}
        {axles.map((cx) => (
          <g key={cx} transform={`translate(${cx} -25)`}>
            <circle r="16.5" fill="url(#intro-rim-light)" />
            <path
              d="M-15.5 -5.500A16.5 16.5 0 0 1 13 -10"
              fill="none"
              stroke="#012f5c"
              strokeOpacity="0.4"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M-19.5 -11A22.5 22.5 0 0 1 -7 -21.3"
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.38"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        ))}
      </Layer>
    </>
  );
}
