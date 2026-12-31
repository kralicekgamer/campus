import { useContext, useLayoutEffect } from "react";
import Layout, { SiteHeader } from "../Layout";
import { NotFoundError } from "../api";
import { SkipIntroContext } from "../intro/IntroGate";
import "./notFound.css";

function NotFound({ title, href, label, onReturn }) {
  const skipIntro = useContext(SkipIntroContext);
  useLayoutEffect(() => {
    skipIntro?.();
    document.title = "404 – Tudy nic nejede | Think different Academy";
  }, [skipIntro]);

  return (
    <div className="not-found">
      <SiteHeader />
      <main>
        <img src="/images/404.svg" alt="Chyba 404" width="810" height="395" />
        <div role="alert">
          <h1>Tudy nic nejede.</h1>
          <p>{title || "Tu stránku jsme nenašli. Zkusíme jinou trasu?"}</p>
        </div>
        <div className="not-found__actions">
          <a href={href} onClick={onReturn}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {href === "/spojeni" ? (
                <>
                  <circle cx="10" cy="10" r="7" />
                  <path d="M15 15l6 6" />
                </>
              ) : (
                <path d="M20 12H4m7-7-7 7 7 7" />
              )}
            </svg>
            {label}
          </a>
          <a href="/">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 11 12 3 21 11M5 10V21H10V14H14V21H19V10" />
            </svg>
            Na úvod
          </a>
        </div>
      </main>
    </div>
  );
}

export default function ErrorPage({ title, href, label, error, onReturn }) {
  if (!error || error instanceof NotFoundError)
    return <NotFound title={title} href={href} label={label} onReturn={onReturn} />;
  return (
    <Layout>
      <section className="error-page surface" role="alert">
        <p className="eyebrow">Chyba načítání</p>
        <h1 className="page-title">{title}</h1>
        <p>Zkontrolujte připojení a zkuste stránku načíst znovu.</p>
        <div className="error-page__actions">
          <button onClick={() => window.location.reload()}>Zkusit znovu</button>
          <a href={href} onClick={onReturn}>
            {label}
          </a>
        </div>
      </section>
    </Layout>
  );
}
