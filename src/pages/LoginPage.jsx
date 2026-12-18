import { useEffect, useRef, useState } from 'react';
import AuthShell from '../components/AuthShell.jsx';
import StorageBanner from '../components/StorageBanner.jsx';
import { api } from '../api.js';
import { getSession, saveSession, safeNext } from '../session.js';

export default function LoginPage() {
  const next = safeNext(new URLSearchParams(location.search).get('next'));
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [lockedUntil, setLockedUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  const input = useRef(null);

  useEffect(() => {
    document.title = 'Trainer admin sign in · Leadrat Training';
    // Already signed in on this device: skip the form.
    const s = getSession();
    if (s) api('api_session', s.token).then((r) => { if (r && r.ok) location.replace(next); }, () => {});
    input.current?.focus();
  }, [next]);

  useEffect(() => {
    if (!lockedUntil) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [lockedUntil]);

  const locked = lockedUntil > now;
  const mins = Math.max(1, Math.ceil((lockedUntil - now) / 60000));

  async function onSubmit(e) {
    e.preventDefault();
    if (busy || locked || !pw) return;
    setBusy(true);
    setErr('');
    try {
      const r = await api('api_login', pw);
      if (r && r.ok && r.token) {
        saveSession(r);
        location.replace(next);
        return;
      }
      if (r && r.locked) { setLockedUntil(+r.retryAt || Date.now() + 15 * 60000); setNow(Date.now()); }
      setErr((r && r.msg) || 'Wrong password.');
      setPw('');
      input.current?.focus();
    } catch (x) {
      const m = x && x.message;
      setErr(m && /password is not set up|Storage not connected/.test(m) ? m : 'Could not reach the server. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <StorageBanner />
      <form className="card auth-card" onSubmit={onSubmit} noValidate>
        <div className="auth-badge" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
        </div>
        <h1>Trainer admin sign in</h1>
        <p className="mut">Manage sessions, attendance and certificates. You stay signed in on this device for 12 hours.</p>

        <label className="f" htmlFor="pw">Admin password</label>
        <div className="pw-row">
          <input
            id="pw"
            ref={input}
            type={show ? 'text' : 'password'}
            autoComplete="current-password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            disabled={busy || locked}
            aria-invalid={!!err}
            aria-describedby="pwErr"
            required
          />
          <button type="button" className="pw-toggle" onClick={() => setShow((v) => !v)} aria-pressed={show} aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? 'Hide' : 'Show'}
          </button>
        </div>

        <p className="err" id="pwErr" role="alert">{locked ? `Too many attempts, try again in ${mins} minute${mins === 1 ? '' : 's'}.` : err}</p>

        <button className="btn pri auth-submit" type="submit" disabled={busy || locked || !pw}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <div className="auth-or" aria-hidden="true"><span>or</span></div>
        <a className="btn auth-client" href="/book">Continue as client</a>
        <p className="auth-note">Clients can book training without a password.</p>
      </form>
    </AuthShell>
  );
}
