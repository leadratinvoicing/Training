// Full-page frame in the Leadrat style, shared by the sign-in and 404 pages.
export default function AuthShell({ children }) {
  return (
    <div className="auth">
      <header className="auth-top">
        <a href="/" className="lockup" aria-label="Leadrat Client Onboarding home">
          <i className="logo" role="img" aria-label="Leadrat"></i>
          <span>Client Onboarding</span>
        </a>
      </header>
      <main className="auth-main">{children}</main>
      <footer className="auth-foot">© Leadrat · Client Onboarding &amp; Training</footer>
    </div>
  );
}
