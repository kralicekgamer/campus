export default function Layout({ children }) {
  return (
    <>
      <header className="site-header">
        <a href="/" className="site-logo" aria-label="Think different Academy – úvod">
          <img src="/brand/logo-white.svg" alt="Think different Academy" />
        </a>
        <nav className="site-nav">
          <a href="/stops">Zastávky</a>
        </nav>
      </header>
      <main className="page">{children}</main>
    </>
  );
}
