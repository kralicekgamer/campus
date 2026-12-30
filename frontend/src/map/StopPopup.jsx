import { useId } from "react";
import LineBadge from "../LineBadge";
import { lineHref } from "../networkSchema";

const FEATURES = [
  [
    "wheelchair_accessible",
    "Bezbariérový přístup",
    <>
      <circle cx="30" cy="12" r="4.8" fill="currentColor" stroke="none" />
      <path d="m28 22 3 16h13l6 13 5-2M30 29h12M22 30a13 13 0 1 0 15 18" />
    </>,
  ],
  [
    "has_shelter",
    "Přístřešek",
    <path d="M8 24 32 12l24 12M14 21v31m36-31v31M22 41h20M23 33h17m-16 8v7m16-7v7" />,
  ],
  ["has_bench", "Lavička", <path d="M14 20h36v14H14zM12 42h40M18 42v8m28-8v8M18 34v8m28-8v8" />],
  [
    "has_ticket_machine",
    "Automat na jízdenky",
    <>
      <rect x="16" y="9" width="32" height="46" rx="4" />
      <rect x="22" y="15" width="20" height="12" rx="2" />
      <path d="M23 34h7m9 0h2m-17 8h16m-14 0v7h12v-7m-6 2v3" />
    </>,
  ],
  [
    "has_display",
    "Odjezdový panel",
    <>
      <rect x="9" y="12" width="46" height="30" rx="4" />
      <path d="M20 22h1m8 0h15M20 32h1m8 0h15M32 42v12m-9 0h18" />
    </>,
  ],
  [
    "has_wifi",
    "Wi-Fi",
    <>
      <path d="M9 24a34 34 0 0 1 46 0M16 32a24 24 0 0 1 32 0m-25 8a13 13 0 0 1 18 0" />
      <circle cx="32" cy="48" r="3" fill="currentColor" stroke="none" />
    </>,
  ],
];

function FeatureIcon({ label, available, shape }) {
  const maskId = useId();
  const status = `${label}: ${available ? "ano" : "ne"}`;
  return (
    <li title={status} className={available ? "map-stop-popup__feature--available" : undefined}>
      <span className="sr-only">{status}</span>
      <svg
        viewBox="0 0 64 64"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {!available && (
          <defs>
            <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
              <rect width="64" height="64" fill="white" stroke="none" />
              <path d="M10 10l44 44" stroke="black" strokeWidth="8" />
            </mask>
          </defs>
        )}
        <g mask={available ? undefined : `url(#${maskId})`}>{shape}</g>
        {!available && <path d="M10 10l44 44" />}
      </svg>
    </li>
  );
}

export default function StopPopup({ stop, lines, preview, popupRef, onClose }) {
  const titleId = useId();
  const features = FEATURES.filter(([key]) => stop[key] != null);
  return (
    <aside ref={popupRef} className="map-stop-popup" role="dialog" aria-labelledby={titleId} tabIndex={-1}>
      <div className="map-stop-popup__header">
        <h2 id={titleId}>
          {preview ? stop.name : <a href={`/stops/${stop.id}`}>{stop.name}</a>}
          {stop.is_on_request && (
            <svg
              className="map-stop-popup__on-request"
              viewBox="0 0 64 64"
              role="img"
              aria-label="Zastávka na znamení"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <title>Zastávka na znamení</title>
              <path d="M22 24a9 9 0 1 1 18 0m-19-9-3-3m13 1V9m10 6 3-3" />
              <path d="M23 52 16 42a3.5 3.5 0 0 1 5-4.8l6 5.3V25a3.5 3.5 0 0 1 7 0v10l10 2.5a5 5 0 0 1 3.5 5.5l-1.6 9z" />
            </svg>
          )}
        </h2>
        <button className="map-stop-popup__close" type="button" onClick={onClose}>
          Zavřít
        </button>
      </div>
      {lines.length > 0 && (
        <ul className="map-stop-popup__lines" aria-label="Linky na zastávce">
          {lines.map((line) => (
            <li key={line.id ?? line.number}>
              {preview ? (
                <LineBadge line={line} />
              ) : (
                <a href={lineHref(line)} aria-label={`Linka ${line.number}: ${line.name}`} title={line.name}>
                  <LineBadge line={line} />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
      {features.length > 0 && (
        <ul className="map-stop-popup__features" aria-label="Vybavení zastávky">
          {features.map(([key, label, shape]) => (
            <FeatureIcon key={key} label={label} available={stop[key]} shape={shape} />
          ))}
        </ul>
      )}
    </aside>
  );
}
