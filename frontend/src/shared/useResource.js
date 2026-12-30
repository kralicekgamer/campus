import { useEffect, useState } from "react";

// Stránky pracují s jedním zdrojem nebo s detailem určeným ID.
export default function useResource(load, id) {
  const [state, setState] = useState({ data: null, error: null });
  useEffect(() => {
    let cancelled = false;
    setState({ data: null, error: null });
    load(id).then(
      (data) => {
        if (!cancelled) setState({ data, error: null });
      },
      (error) => {
        if (!cancelled) setState({ data: null, error });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [load, id]);
  return state;
}
