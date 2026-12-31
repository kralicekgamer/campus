import "./stops.css";
import Notice from "./shared/Notice";
import ErrorPage from "./shared/ErrorPage";
import useResource from "./shared/useResource";
import { Board } from "./timetable/Board";
import { useEffect } from "react";
import { getStop, getStopLines, NotFoundError } from "./api";
import Layout from "./Layout";
import LineBadge from "./LineBadge";
import StopImage from "./StopImage";

const FEATURES = [
  ["wheelchair_accessible", "Bezbariérový přístup"],
  ["has_shelter", "Přístřešek"],
  ["has_ticket_machine", "Automat na jízdenky"],
  ["has_wifi", "Wi-Fi"],
  ["is_on_request", "Zastávka na znamení"],
];

// Warning-style items: shown with a warning triangle and red instead of a green check.
const WARNINGS = new Set(["is_on_request"]);

// Return to the list with the search the user came from (/stops?q=…), if any.
function backHref() {
  try {
    const ref = new URL(document.referrer);
    if (ref.origin === window.location.origin && ref.pathname === "/stops") return `/stops${ref.search}`;
  } catch {
    // no or invalid referrer
  }
  return "/stops";
}

export default function StopDetailPage({ id }) {
  const { data: stop, error } = useResource(getStop, id);
  const { data: lines, error: linesError } = useResource(getStopLines, id);

  useEffect(() => {
    if (stop) document.title = `${stop.name} – Think different Academy`;
  }, [stop]);

  if (error)
    return (
      <ErrorPage
        error={error}
        title={error instanceof NotFoundError ? "Zastávka nebyla nalezena" : "Zastávku se nepodařilo načíst"}
        href={backHref()}
        label="Zpět na zastávky"
      />
    );

  return (
    <Layout>
      <a className="back-link" href={backHref()}>
        ← Všechny zastávky
      </a>
      {!stop ? (
        <Notice>Načítám zastávku…</Notice>
      ) : (
        <article className="stop-detail">
          <StopImage stop={stop} />
          <div>
            <h1 className="page-title">{stop.name}</h1>
            <section className="stop-detail__lines" aria-label="Linky na zastávce">
              {linesError ? (
                <Notice error retry={() => window.location.reload()}>
                  {linesError.message}
                </Notice>
              ) : !lines ? (
                <Notice>Načítám linky…</Notice>
              ) : lines.length === 0 ? (
                <Notice>Tuto zastávku zatím neobsluhuje žádná linka.</Notice>
              ) : (
                <ul>
                  {lines.map((line) => (
                    <li key={line.id}>
                      <a
                        href={`/linky/${line.id}`}
                        aria-label={`Linka ${line.number}: ${line.name}`}
                        title={line.name}
                      >
                        <LineBadge line={line} />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <ul className="features">
              {FEATURES.map(([key, label]) => (
                <li
                  key={key}
                  className={
                    !stop[key]
                      ? "feature"
                      : WARNINGS.has(key)
                        ? "feature feature--warning"
                        : "feature feature--yes"
                  }
                >
                  <span aria-hidden="true">{!stop[key] ? "✕" : WARNINGS.has(key) ? "⚠\u{FE0E}" : "✓"}</span>{" "}
                  {label}
                  <span className="sr-only">: {stop[key] ? "ano" : "ne"}</span>
                </li>
              ))}
            </ul>
          </div>
          <Board stopId={id} />
        </article>
      )}
    </Layout>
  );
}
