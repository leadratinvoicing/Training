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
    document.title = 'Book Your Training Slot · Leadrat Training';
    // Already signed in on this device: skip the form.
    const s = getSession();
    if (s) api('api_session', s.token).then((r) => { if (r && r.ok) location.replace(next); }, () => {});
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
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></svg>
        </div>
        <h1>Book Your Training Slot</h1>

        <a className="btn pri auth-client" href="/book/start">Continue for Booking</a>

        {/* Trainer sign-in: kept small, below the booking button. */}
        <div className="auth-or" aria-hidden="true"><span>Trainer admin</span></div>
        <label className="f auth-sm-label" htmlFor="pw">Admin password</label>
        <div className="pw-row auth-sm">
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
            {show ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" /><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" /><path d="M1 1l22 22" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
            )}
          </button>
        </div>

        <p className="err auth-sm-err" id="pwErr" role="alert">{locked ? `Too many attempts, try again in ${mins} minute${mins === 1 ? '' : 's'}.` : err}</p>

        <button className="btn auth-submit auth-sm-btn" type="submit" disabled={busy || locked || !pw}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthShell>
  );
}
