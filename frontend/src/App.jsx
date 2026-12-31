import { useEffect, useState } from "react";
import { getTeam } from "./api";
import Layout from "./Layout";
import "./home.css";

export default function App() {
  const [team, setTeam] = useState(null);
  const [teamError, setTeamError] = useState("");
  useEffect(() => {
    let disposed = false;
    let retry;
    async function loadTeam() {
      try {
        const data = await getTeam();
        if (!disposed) setTeam(data);
      } catch {
        if (!disposed) {
          setTeamError("Tým se nepodařilo načíst. Zkouším to znovu…");
          retry = window.setTimeout(loadTeam, 3000);
        }
      }
    }
    loadTeam();
    return () => {
      disposed = true;
      window.clearTimeout(retry);
    };
  }, []);

  return (
    <div className="home">
      <Layout>
        <div className="landing-page">
          <h1>Think different Academy</h1>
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
            <a className="status-link" href="/status">
              Status
            </a>
          </footer>
        </div>
      </Layout>
    </div>
  );
}
