import { useEffect, useState } from 'react';
import BookingPage from './BookingPage.jsx';
import AuthShell from '../components/AuthShell.jsx';
import { api } from '../api.js';
import { getSession, clearSession } from '../session.js';

const toLogin = () => location.replace('/admin/login?next=' + encodeURIComponent('/admin'));

/** "/admin": only opens with a valid trainer session; otherwise sends the visitor to the sign-in page. */
export default function AdminGate() {
  const [state, setState] = useState('checking');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    document.title = 'Trainer admin · Leadrat Training';
    const s = getSession();
    if (!s) return toLogin();
    api('api_session', s.token).then(
      (r) => { if (r && r.ok) setState('ok'); else { clearSession(); toLogin(); } },
      (x) => { setMsg((x && /database limit/.test(x.message || '') && x.message) || ''); setState(x && x.message === 'Storage not connected' ? 'nostore' : 'error'); }
    );
  }, []);

  if (state === 'ok') return <BookingPage admin />;
  return (
    <AuthShell>
      <section className="card nf" aria-live="polite">
        {state === 'checking' && <p className="mut">Checking your trainer session…</p>}
        {state === 'nostore' && <p className="err">Storage not connected. Add FIREBASE_SERVICE_ACCOUNT in Vercel, then redeploy.</p>}
        {state === 'error' && (
          <>
            <p className="err">{msg || 'Could not reach the server.'}</p>
            <div className="btns nf-btns"><button className="btn pri" onClick={() => location.reload()}>Try again</button></div>
          </>
        )}
      </section>
    </AuthShell>
  );
}
