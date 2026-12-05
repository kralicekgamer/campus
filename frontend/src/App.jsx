import { useEffect, useState } from "react";
import { getTeam } from "./api";

export default function App() {
  const [team, setTeam] = useState(null);
  const [teamError, setTeamError] = useState("");

  useEffect(() => {
    getTeam()
      .then(setTeam)
      .catch((error) => setTeamError(error.message));
  }, []);

  return (
    <main className="landing-page">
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
      </footer>
    </main>
  );
}
