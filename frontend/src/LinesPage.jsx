import { useEffect, useState } from "react";
import { getLines } from "./api";
import Layout from "./Layout";

const TYPE_LABELS = { metro: "Metro", bus: "Autobus", tram: "Tramvaj", train: "Vlak" };

// Dark text on light line colours (e.g. yellow), white text on dark ones.
function textColorFor(hex) {
  const match = /^#([0-9a-f]{6})$/i.exec(hex ?? "");
  if (!match) return "var(--tda-white)";
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(match[1].slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "var(--tda-black)" : "var(--tda-white)";
}

export default function LinesPage() {
  const [lines, setLines] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getLines().then(setLines).catch((e) => setError(e.message));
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
        <ul className="line-list">
          {lines.map((line) => (
            <li key={line.id} className="line-card" style={{ "--line-color": line.color }}>
              <span
                className="line-card__number"
                style={{ color: textColorFor(line.color) }}
                aria-label={`Linka ${line.number}`}
              >
                {line.number}
              </span>
              <span className="line-card__body">
                <span className="line-card__name">{line.name}</span>
                <span className="line-card__meta">
                  <span>{TYPE_LABELS[line.type] ?? line.type}</span>
                  <span className="line-card__color">
                    <span className="line-card__swatch" aria-hidden="true" />
                    {line.color}
                  </span>
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Layout>
  );
}
