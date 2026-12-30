import { useEffect, useState } from "react";
import { getStopLines } from "../api";
import { transferLines } from "../lineRoutes";

// Výpadek jedné zastávky nesmí skrýt ostatní ani zablokovat detail.
export async function loadStopLines(ids, currentLineId) {
  const entries = await Promise.all(
    [...new Set(ids)].map(async (id) => {
      const lines = await getStopLines(id).catch(() => []);
      return [id, currentLineId == null ? lines : transferLines(lines, currentLineId)];
    }),
  );
  return Object.fromEntries(entries.filter(([, lines]) => lines.length));
}

export default function useStopLines(ids, currentLineId) {
  const [lines, setLines] = useState({});
  useEffect(() => {
    if (!ids.length) return;
    let cancelled = false;
    loadStopLines(ids, currentLineId).then((result) => {
      if (!cancelled) setLines(result);
    });
    return () => {
      cancelled = true;
    };
  }, [ids, currentLineId]);
  return lines;
}
