export function SiteHeader() {
  return (
    <header className="site-header">
      <a href="/" className="site-logo" aria-label="Think different Academy – úvod">
        <img src="/brand/logo-white.svg" alt="Think different Academy" />
      </a>
      <nav className="site-nav">
        <a href="/stops">Zastávky</a>
        <a href="/linky">Linky</a>
        <a href="/mapa">Mapa</a>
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
