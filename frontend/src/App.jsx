import { useEffect, useState } from "react";

export default function App() {
  // Tuhle hodnotu zobrazujeme na stránce. Než API odpoví, ukážeme „Načítám…“.
  const [status, setStatus] = useState("Načítám…");

  useEffect(() => {
    // Po otevření stránky se zeptáme backendu na jeho stav.
    fetch("/api/v1/health")
      .then((response) => {
        if (!response.ok) {
          throw new Error("Health API request failed");
        }

        // Přečteme odpověď jako JSON, například {"status": "ok"}.
        return response.json();
      })
      // Z odpovědi vezmeme hodnotu „ok“, převedeme ji na „OK“ a zobrazíme ji.
      .then((data) => setStatus(data.status.toUpperCase()))
      // Když požadavek selže, stránka zobrazí „Status: Nedostupný“.
      .catch(() => setStatus("Nedostupný"));
  }, []); // Prázdný seznam říká Reactu, aby požadavek při změně stavu neopakoval.

  return (
    <main className="landing-page">
      <div>
        <h1>Think different Academy</h1>
        <p>Status: {status}</p>
      </div>
    </main>
  );
}
