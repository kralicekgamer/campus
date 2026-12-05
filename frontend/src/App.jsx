import { useEffect, useState } from "react";
import { getTeam } from "./api";

export default function App() {
  const [team, setTeam] = useState(null);
  const [teamError, setTeamError] = useState("");
  const [status, setStatus] = useState("Načítám…");

  useEffect(() => {
    getTeam()
      .then(setTeam)
      .catch((error) => setTeamError(error.message));

    fetch("/api/v1/health")
      .then((response) => {
        if (!response.ok) {
          throw new Error("Health API request failed");
        }
        return response.json();
      })
      .then((data) => setStatus(data.status.toUpperCase()))
      .catch(() => setStatus("Nedostupný"));
  }, []);

  return (
    <main className="landing-page">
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
    </main>
  );
}
