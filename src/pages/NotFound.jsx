import { useEffect } from 'react';
import AuthShell from '../components/AuthShell.jsx';

export default function NotFound() {
  useEffect(() => { document.title = 'Page not found · Leadrat Training'; }, []);
  return (
    <AuthShell>
      <section className="card nf">
        <p className="nf-code" aria-hidden="true">404</p>
        <h1>Page not found</h1>
        <p className="mut">The page <code>{location.pathname}</code> doesn’t exist or has moved. Use the links below to get back on track.</p>
        <div className="btns nf-btns">
          <a className="btn pri" href="/book">Go to booking</a>
          <a className="btn" href="/admin/login">Trainer login</a>
        </div>
      </section>
    </AuthShell>
  );
}
