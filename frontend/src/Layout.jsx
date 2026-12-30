import "./layout.css";
import { useRef, useState } from "react";

export const sections = [
  { href: "/spojeni", label: "Spojení" },
  { href: "/stops", label: "Zastávky" },
  { href: "/linky", label: "Linky" },
  { href: "/mapa", label: "Mapa" },
];

export function SiteHeader({ path = globalThis.location?.pathname ?? "/" }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef(null);

  function closeMenuOnEscape(event) {
    if (event.key === "Escape" && menuOpen) {
      setMenuOpen(false);
      menuButton.current?.focus();
    }
  }

  return (
    <header className="site-header" onKeyDown={closeMenuOnEscape}>
      <a href="/" className="site-logo" aria-label="Think different Academy – úvod">
        <img src="/brand/logo-white.svg" alt="Think different Academy" />
      </a>
      <button
        ref={menuButton}
        className="site-menu-toggle"
        type="button"
        aria-label="Menu"
        aria-controls="site-navigation"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((open) => !open)}
      >
        <svg
          viewBox="0 0 24 24"
          width="24"
          height="24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d={menuOpen ? "M6 6l12 12M18 6L6 18" : "M3 6h18M3 12h18M3 18h18"} />
        </svg>
      </button>
      <nav
        id="site-navigation"
        aria-label="Hlavní navigace"
        className="site-nav"
        onClick={() => setMenuOpen(false)}
      >
        {sections.map(({ href, label }) => (
          <a
            key={href}
            href={href}
            aria-current={path === href ? "page" : path.startsWith(href + "/") ? "location" : undefined}
          >
            {label}
          </a>
        ))}
      </nav>
    </header>
  );
}

export default function Layout({ children }) {
  return (
    <>
      <SiteHeader />
      <main className="page">{children}</main>
    </>
  );
}
