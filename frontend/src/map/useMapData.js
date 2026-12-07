import { useEffect, useState } from "react";

/**
 * Načte data vrstvy z API. Stejný hook použijí i linky a vozidla, až budou mít endpoint.
 * Vrací { status: "idle" | "loading" | "error" | "ready", data, error }.
 */
export default function useMapData(url) {
  const [state, setState] = useState({ status: url ? "loading" : "idle", data: [], error: "" });

  useEffect(() => {
    if (!url) return undefined;
    const controller = new AbortController();
    setState({ status: "loading", data: [], error: "" });
    fetch(url, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Server odpověděl chybou (HTTP ${res.status}).`);
        return res.json();
      })
      .then((data) => {
        if (!Array.isArray(data)) throw new Error("Neočekávaný formát odpovědi.");
        setState({ status: "ready", data, error: "" });
      })
      .catch((e) => {
        if (e.name !== "AbortError") setState({ status: "error", data: [], error: e.message });
      });
    return () => controller.abort();
  }, [url]);

  return state;
}
