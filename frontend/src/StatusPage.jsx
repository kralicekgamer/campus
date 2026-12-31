import { useEffect, useState } from "react";
import Layout from "./Layout";
import { API_URL } from "./api";
import "./status.css";

export async function checkServices(signal) {
  const web = fetch("/", { method: "HEAD", cache: "no-store", signal })
    .then((response) => response.ok)
    .catch(() => false);
  let backend = false;
  let database = null;
  try {
    const response = await fetch(`${API_URL}/v1/health`, { cache: "no-store", signal });
    const data = await response.json();
    if (response.ok && data.status === "ok") {
      backend = true;
      database = true;
    } else if (response.status === 503 && data.status === "loading") {
      backend = true;
      database = false;
    }
  } catch {
    // Bez platné odpovědi backendu nelze zjistit stav databáze.
  }
  return { web: await web, backend, database, checked: new Date() };
}

function Indicator({ value, children }) {
  return (
    <span className="service-indicator" data-online={value}>
      {children}
    </span>
  );
}

export function StatusPanel({ result, dev = import.meta.env.DEV, git }) {
  const commit = dev ? git?.commit : import.meta.env.VITE_GIT_COMMIT?.slice(0, 7);
  const services = [
    ["Frontend", result?.web],
    ["Backend", result?.backend],
    ["MySQL", result?.database],
  ];
  const online = result && services.every(([, value]) => value);
  return (
    <section className="system-status">
      <a href="/">← Na úvod</a>
      <header>
        <h1 className="page-title">Status</h1>
        <span className={dev ? "dev-mode" : "production-mode"}>
          {dev ? "Lokální vývoj · DEV mód" : "Produkce"}
        </span>
      </header>
      <div className="status-grid">
        <section>
          <h2>Stav systému</h2>
          <strong role="status">
            <Indicator value={online}>{!result ? "Kontroluji…" : online ? "Online" : "Výpadek"}</Indicator>
          </strong>
          <p>Poslední kontrola {result ? result.checked.toLocaleTimeString("cs-CZ") : "—"}</p>
        </section>
        <section>
          <h2>Dostupnost služeb v kontejnerech</h2>
          <dl>
            {services.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>
                  <Indicator value={value}>
                    {!result ? "Kontroluji…" : value === null ? "Nelze ověřit" : value ? "Online" : "Offline"}
                  </Indicator>
                </dd>
              </div>
            ))}
          </dl>
        </section>
        {dev && (
          <section>
            <h2>Větev</h2>
            <code>{git?.branch || "Neznámá"}</code>
            <p className="working-tree">
              Necommitované změny{" "}
              <b data-dirty={git?.dirty}>{git?.dirty == null ? "Nelze ověřit" : git.dirty ? "Ano" : "Ne"}</b>
            </p>
          </section>
        )}
        <section className={dev ? undefined : "production-commit"}>
          <h2>Commit</h2>
          <code>{commit || "Neznámý"}</code>
        </section>
      </div>
      <p>Kontrola probíhá automaticky každých 10 sekund.</p>
    </section>
  );
}

export default function StatusPage() {
  const [result, setResult] = useState(null);
  const [git, setGit] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]);
      const version = import.meta.env.DEV
        ? fetch("/__git-status", { signal, cache: "no-store" })
            .then((response) => response.json())
            .catch(() => null)
        : null;
      const [next, current] = await Promise.all([checkServices(signal), version]);
      if (!controller.signal.aborted) {
        setResult(next);
        setGit(current);
      }
    }
    refresh();
    const timer = window.setInterval(refresh, 10000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, []);
  return (
    <Layout>
      <StatusPanel result={result} git={git} />
    </Layout>
  );
}
