/*
 * Plochý elektrobus pro úvodní animaci, jede doprava.
 * Souřadnice: šířka 400, země je na y = 0, karoserie jde do záporných y.
 * Každá pohyblivá část je samostatné SVG = vlastní vrstva na GPU. Vykreslí se jednou
 * a při jízdě se už jen posouvá a otáčí. Třídy js-* jsou úchyty pro SiteIntro.jsx.
 */
export const BUS = { width: 400, rearAxle: 92, frontAxle: 300, wheelRadius: 25 };
export const AXLE_MID = (BUS.rearAxle + BUS.frontAxle) / 2;

const BODY =
  "M30 -148H342C368 -148 381 -140 387 -118L395 -74Q398 -63 398 -52V-34Q398 -19 383 -19H19Q4 -19 4 -34V-122Q4 -148 30 -148Z";
const WINDSHIELD =
  "M351 -130H358C370 -130 374 -126 377 -114L386 -78Q387 -72 381 -72H351Q346 -72 346 -77V-125Q346 -130 351 -130Z";

const WINDOWS = [
  [16, 50],
  [72, 68],
  [206, 58],
  [270, 34],
];

// [x, y hlavy, poloměr, barva]: cestující za okny
const PASSENGERS = [
  [42, -98, 8.5, "#6dd4b1"],
  [96, -101, 9, "#ffffff"],
  [120, -95, 8, "#91f5ad"],
  [226, -99, 8.5, "#91f5ad"],
  [248, -96, 8, "#ffffff"],
];

// Karoserie s vyříznutými okny: sklo a cestující leží ve vrstvách pod ní.
const SHELL =
  BODY +
  WINDOWS.map(
    ([x, w]) =>
      `M${x + 7} -130h${w - 14}a7 7 0 0 1 7 7v40a7 7 0 0 1 -7 7h${14 - w}a7 7 0 0 1 -7 -7v-40a7 7 0 0 1 7 -7Z`,
  ).join("");

/** Vrstva autobusu; box = [x, y, šířka, výška] v jednotkách kresby, --u = velikost jednotky v px. */
export function Layer({ box: [x, y, width, height], className = "", children }) {
  return (
    <svg
      className={`intro-layer ${className}`}
      viewBox={`${x} ${y} ${width} ${height}`}
      style={{
        left: `calc(var(--u) * ${x - AXLE_MID})`,
        top: `calc(var(--u) * ${y})`,
        width: `calc(var(--u) * ${width})`,
        height: `calc(var(--u) * ${height})`,
      }}
    >
      {children}
    </svg>
  );
}

/** Otáčející se střed kola. */
function Wheel({ cx }) {
  return (
    <Layer box={[cx - 22, -47, 44, 44]} className="js-wheel">
      <g transform={`translate(${cx} -25)`}>
        <circle r="16.5" fill="#ffffff" />
        {[0, 72, 144, 216, 288].map((angle) => (
          <path
            key={angle}
            d="M-2.6 -5.5L-4.6 -13A14 14 0 0 1 4.6 -13L2.6 -5.5Z"
            fill="#0257a5"
            transform={`rotate(${angle})`}
          />
        ))}
        <circle r="5" fill="#91f5ad" />
        <circle r="2" fill="#0257a5" />
        {/* ventilek: díky němu je otáčení čitelné */}
        <circle cx="0" cy="18.6" r="1.6" fill="#91f5ad" />
      </g>
    </Layer>
  );
}

function Door({ x, width }) {
  const leaf = width / 2 - 2;
  return (
    <g>
      <rect x={x} y="-132" width={width} height="106" rx="6" fill="#023e77" />
      {[x + 1.5, x + width / 2 + 0.5].map((leafX) => (
        <g key={leafX}>
          <rect x={leafX} y="-129" width={leaf} height="100" rx="4" fill="url(#intro-glass)" />
          <path d={`M${leafX} -92L${leafX + leaf} -118V-104L${leafX} -78Z`} fill="#ffffff" opacity="0.16" />
        </g>
      ))}
      <path
        d={`M${x + width / 2 - 4} -84V-58M${x + width / 2 + 4} -84V-58`}
        stroke="#91f5ad"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </g>
  );
}

export function BusDefs() {
  return (
    <>
      <linearGradient id="intro-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.62" stopColor="#ffffff" />
        <stop offset="1" stopColor="#d5ecf0" />
      </linearGradient>
      <linearGradient id="intro-glass" x1="0" y1="0" x2="0.35" y2="1">
        <stop offset="0" stopColor="#49b3b4" />
        <stop offset="0.55" stopColor="#2592b8" />
        <stop offset="1" stopColor="#0257a5" />
      </linearGradient>
      <linearGradient id="intro-beam" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.6" />
        <stop offset="0.3" stopColor="#91f5ad" stopOpacity="0.26" />
        <stop offset="1" stopColor="#91f5ad" stopOpacity="0" />
      </linearGradient>
      <radialGradient id="intro-spark">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
        <stop offset="0.25" stopColor="#91f5ad" stopOpacity="0.7" />
        <stop offset="1" stopColor="#91f5ad" stopOpacity="0" />
      </radialGradient>
      <clipPath id="intro-body-clip">
        <path d={BODY} />
      </clipPath>
      <clipPath id="intro-window-clip">
        {WINDOWS.map(([x, width]) => (
          <rect key={x} x={x} y="-130" width={width} height="54" rx="7" />
        ))}
      </clipPath>
    </>
  );
}

export default function IntroBus() {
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
      <Layer box={[0, -8, 400, 16]}>
        <ellipse cx="200" cy="0" rx="196" ry="5" fill="#012f5c" opacity="0.45" />
      </Layer>
      <Layer box={[385, -108, 340, 118]} className="js-beam">
        <path d="M389 -47L720 -104V6L389 -33Z" fill="url(#intro-beam)" />
      </Layer>

      <div className="intro-body js-body">
        <Layer box={[262, -210, 88, 88]} className="js-spark">
          <circle cx="306" cy="-166" r="42" fill="url(#intro-spark)" />
        </Layer>
        <Layer box={[0, -180, 404, 110]}>
          {/* střecha: baterie, klimatizace a žárovka, která dostane nápad */}
          <rect x="58" y="-160" width="104" height="18" rx="8" fill="#6dd4b1" />
          <path d="M72 -154H104M72 -149H104" stroke="#2592b8" strokeWidth="2" strokeLinecap="round" />
          <rect x="196" y="-157" width="66" height="14" rx="7" fill="#d5ecf0" />
          <rect x="300.5" y="-157" width="11" height="10" rx="2.5" fill="#023e77" />
          <circle cx="306" cy="-166" r="10" fill="#d5ecf0" />
          {WINDOWS.map(([x, width]) => (
            <rect key={x} x={x} y="-130" width={width} height="54" rx="7" fill="url(#intro-glass)" />
          ))}
        </Layer>
        <Layer box={[10, -120, 260, 52]} className="js-passengers">
          {PASSENGERS.map(([x, y, r, color]) => (
            <g key={x} fill={color} opacity="0.92">
              <circle cx={x} cy={y} r={r} />
              <path
                d={`M${x - r * 1.6} -70V${y + r * 2.2}Q${x - r * 1.6} ${y + r * 1.15} ${x} ${y + r * 1.15}T${x + r * 1.6} ${y + r * 2.2}V-70Z`}
              />
            </g>
          ))}
        </Layer>
        <Layer box={[0, -180, 404, 164]}>
          <path d={SHELL} fillRule="evenodd" fill="url(#intro-body)" />
          <g clipPath="url(#intro-body-clip)">
            <rect x="0" y="-31" width="400" height="14" fill="#6dd4b1" />
            <rect x="0" y="-33" width="400" height="2.5" fill="#91f5ad" />
            <path d="M0 -141H400" stroke="#d5ecf0" strokeWidth="3" />
            {/* spáry panelů a servisní dvířka */}
            <path
              d="M145 -60V-33M202 -60V-33M264 -60V-33"
              stroke="#0257a5"
              strokeOpacity="0.16"
              strokeWidth="1.5"
            />
            <rect
              x="14"
              y="-57"
              width="34"
              height="19"
              rx="4"
              fill="none"
              stroke="#0257a5"
              strokeOpacity="0.28"
              strokeWidth="1.6"
            />
            <path d="M33 -55L26 -46.500H31L29 -40L36.5 -49H31.500Z" fill="#0070bb" />
          </g>
          <g clipPath="url(#intro-window-clip)">
            <path
              d="M28 -70L64 -134H78L42 -70ZM88 -70L124 -134H132L96 -70ZM214 -70L250 -134H266L230 -70Z"
              fill="#ffffff"
              opacity="0.18"
            />
            <path d="M0 -112H310" stroke="#023e77" strokeOpacity="0.28" strokeWidth="1.6" />
          </g>

          <Door x={148} width={50} />

          {/* kabina s řidičem */}
          <path d={WINDSHIELD} fill="url(#intro-glass)" />
          <g fill="#ffffff">
            <circle cx="357" cy="-99" r="8" />
            <path d="M347 -72V-82Q347 -90 356 -90T366 -80V-72Z" />
          </g>
          <path d="M371 -72L375 -87" stroke="#023e77" strokeWidth="3" strokeLinecap="round" />
          <path d="M356 -72L371 -127L375 -119L363 -72Z" fill="#ffffff" opacity="0.2" />
          <Door x={310} width={31} />

          {/* linka se zastávkami na boku */}
          <path d="M16 -68H140M204 -68H304" stroke="#91f5ad" strokeWidth="4.5" strokeLinecap="round" />
          {[30, 78, 126, 218, 290].map((x) => (
            <circle key={x} cx={x} cy="-68" r="4" fill="#ffffff" stroke="#0070bb" strokeWidth="2.2" />
          ))}

          {/* oficiální znak beze změny, jen zmenšený */}
          <image href="/brand/crest.svg" x="222" y="-59" width="21" height="23" />

          {/* směrová tabule */}
          <rect x="206" y="-146" width="92" height="13" rx="4" fill="#023e77" />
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

          {/* světla, nárazník a zrcátko */}
          <rect
            x="381"
            y="-49"
            width="15"
            height="17"
            rx="6"
            fill="#ffffff"
            stroke="#49b3b4"
            strokeWidth="2"
          />
          <circle cx="389" cy="-40.5" r="3.5" fill="#91f5ad" />
          <rect x="4" y="-62" width="6" height="22" rx="3" fill="#2592b8" />
          <path d="M374 -26H393" stroke="#023e77" strokeWidth="4" strokeLinecap="round" />
          <path
            d="M377 -130Q394 -132 395 -119"
            fill="none"
            stroke="#023e77"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <rect x="390" y="-120" width="10" height="25" rx="4.5" fill="#023e77" />
        </Layer>
        <Layer box={[294, -178, 24, 24]} className="js-bulb">
          <circle cx="306" cy="-166" r="10" fill="#91f5ad" />
          <path
            d="M301 -170A7 7 0 0 1 306 -173"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </Layer>
      </div>

      <Layer box={[56, -62, 280, 64]}>
        {[BUS.rearAxle, BUS.frontAxle].map((cx) => (
          <g key={cx} transform={`translate(${cx} -25)`}>
            <path d="M-33 6V0A33 33 0 0 1 33 0V6Z" fill="#023e77" />
            <circle r="25" fill="#1a1a1a" />
            <circle r="21" fill="none" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1.5" />
          </g>
        ))}
      </Layer>
      <Wheel cx={BUS.rearAxle} />
      <Wheel cx={BUS.frontAxle} />
      <Layer box={[56, -62, 280, 64]}>
        {/* odlesk se s kolem neotáčí */}
        {[BUS.rearAxle, BUS.frontAxle].map((cx) => (
          <path
            key={cx}
            transform={`translate(${cx} -25)`}
            d="M-11 -11A15.5 15.5 0 0 1 4 -15"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.7"
            strokeWidth="2"
            strokeLinecap="round"
          />
        ))}
      </Layer>
    </>
  );
}
