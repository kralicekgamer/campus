import { useState } from "react";
import Layout from "./Layout";
import { getStops } from "./api";
import { SearchForm } from "./connections/SearchForm";
import Results from "./connections/Results";
import Notice from "./shared/Notice";
import useResource from "./shared/useResource";
import "./connections/connections.css";

export default function ConnectionsPage() {
  const [query] = useState(() => Object.fromEntries(new URLSearchParams(window.location.search)));
  const { data: stops, error } = useResource(getStops);
  return (
    <Layout>
      <div className="connections">
        <h1 className="page-title">Spojení</h1>
        {error ? (
          <Notice error retry={() => window.location.reload()}>
            Nepodařilo se načíst zastávky.
          </Notice>
        ) : stops ? (
          <SearchForm stops={stops} query={query} />
        ) : (
          <Notice>Načítám zastávky…</Notice>
        )}
        {query.from && query.to && <Results query={query} formReady={!!(stops || error)} />}
      </div>
    </Layout>
  );
}
