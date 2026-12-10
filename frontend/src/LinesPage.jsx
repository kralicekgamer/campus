import { useEffect, useState } from "react";
import { getLines } from "./api";
import Layout from "./Layout";
import LineBadge from "./LineBadge";
import { typeLabel } from "./lineStyle";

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
            <li key={line.id}>
              <a
                className="line-card"
                href={`/linky/${line.id}`}
                style={{ "--line-color": line.color }}
                aria-label={`Linka ${line.number}: ${line.name}, ${typeLabel(line.type)}`}
              >
                <LineBadge line={line} />
                <span className="line-card__body">
                  <span className="line-card__name">{line.name}</span>
                  <span className="line-card__meta">{typeLabel(line.type)}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Layout>
  );
}
