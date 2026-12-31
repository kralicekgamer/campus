import { Component, Suspense, createContext, lazy, useCallback, useEffect, useState } from "react";

// GSAP i animace se stahují jen tehdy, když se mají opravdu přehrát.
const SiteIntro = lazy(() => import("./SiteIntro"));

const PENDING = "intro-pending"; // třídu nastavuje skript v index.html ještě před prvním vykreslením
const params = new URLSearchParams(globalThis.location?.search);
// Jen pro vývoj: ?introAt=1.4 zastaví animaci v daném čase (v sekundách).
const freezeAt = import.meta.env.DEV && params.has("introAt") ? Number(params.get("introAt")) : null;
const playOnLoad =
  globalThis.document?.documentElement.classList.contains(PENDING) ||
  (import.meta.env.DEV && (params.has("intro") || freezeAt !== null));

export function revealSite() {
  document.documentElement.classList.remove(PENDING);
}

/** Když animace spadne nebo se nestáhne, web se prostě ukáže. */
class IntroBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    revealSite();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export const SkipIntroContext = createContext(null);

export default function IntroGate({ children }) {
  const [run, setRun] = useState(playOnLoad ? 1 : 0); // 0 = nehraje, jinak pořadí přehrání
  const [speed, setSpeed] = useState(Number(params.get("introSpeed")) || 1);
  const finish = useCallback(() => setRun(0), []);
  const skip = useCallback(() => {
    revealSite();
    finish();
  }, [finish]);

  // Jen pro vývoj: Shift+I nebo replayIntro(0.3) v konzoli přehraje animaci znovu.
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    let count = 1;
    window.replayIntro = (nextSpeed = 1) => {
      window.scrollTo(0, 0);
      setSpeed(nextSpeed);
      count += 1;
      setRun(count);
    };
    const onKeyDown = (event) => {
      if (
        event.shiftKey &&
        event.code === "KeyI" &&
        !event.ctrlKey &&
        !event.target.closest?.("input, textarea")
      ) {
        window.replayIntro();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      delete window.replayIntro;
    };
  }, []);

  return (
    <SkipIntroContext.Provider value={skip}>
      {children}
      {run > 0 && (
        <IntroBoundary key={run}>
          <Suspense fallback={null}>
            <SiteIntro
              speed={import.meta.env.DEV ? speed : 1}
              freezeAt={run === 1 ? freezeAt : null}
              onReady={revealSite}
              onDone={finish}
            />
          </Suspense>
        </IntroBoundary>
      )}
    </SkipIntroContext.Provider>
  );
}
