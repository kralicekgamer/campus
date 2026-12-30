import { useEffect, useState } from "react";
import { getTeam } from "./api";
import Layout from "./Layout";
import "./home.css";

export default function App() {
  const [team, setTeam] = useState(null);
  const [teamError, setTeamError] = useState("");
  const [status, setStatus] = useState("Čekám na spuštění serveru a databáze…");

  useEffect(() => {
    let disposed = false;
    let checking = false;
    let teamLoaded = false;

    async function checkStatus() {
      if (checking) {
        return;
      }

      checking = true;
      try {
        const response = await fetch("/api/v1/health");
        const data = await response.json();
        if (disposed) {
          return;
        }

        if (!response.ok) {
          setStatus(data.status === "loading" ? "Databáze se načítá…" : "Server není dostupný");
          return;
        }

        setStatus("OK");
        if (!teamLoaded) {
          try {
            const loadedTeam = await getTeam();
            if (!disposed) {
              setTeam(loadedTeam);
              setTeamError("");
              teamLoaded = true;
            }
          } catch (error) {
            if (!disposed) {
              setTeamError(error.message);
            }
          }
        }
      } catch {
        if (!disposed) {
          setStatus("Čekám na spuštění serveru a databáze…");
        }
      } finally {
        checking = false;
      }
    }

    checkStatus();
    const intervalId = window.setInterval(checkStatus, 3000);
    return () => {
      disposed = true;
      window.clearInterval(intervalId);
    };
  }, []);

  return (
    <div className="home">
      <Layout>
        <div className="landing-page">
          <h1>Think different Academy</h1>
          <p>Status: {status}</p>
          <footer className="team-signature">
            {team ? (
              <>
                <strong>{team.name}</strong>
                <span>Členové: {team.members.map((member) => member.name).join(", ")}</span>
              </>
            ) : teamError ? (
              <span role="alert">{teamError}</span>
            ) : (
              <span>Načítání týmu…</span>
            )}
          </footer>
        </div>
      </Layout>
    </div>
  );
}
