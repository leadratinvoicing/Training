import { useEffect, useRef, useState } from 'react';
import AuthShell from '../components/AuthShell.jsx';
import StorageBanner from '../components/StorageBanner.jsx';
import EyeButton from '../components/EyeButton.jsx';
import { api } from '../api.js';
import { getSession, saveSession, safeNext } from '../session.js';
import { STAFF_DOMAIN, emailLocal, localProblem } from '../staff.js';

export default function LoginPage() {
  const next = safeNext(new URLSearchParams(location.search).get('next'));
  // 'team': Leadrat team email + password. 'master': the master admin password (ADMIN_PASSWORD).
  const [mode, setMode] = useState('team');
  const [local, setLocal] = useState('');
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
  const team = mode === 'team';

  function switchMode() { setMode(team ? 'master' : 'team'); setPw(''); setErr(''); }

  async function onSubmit(e) {
    e.preventDefault();
    if (busy || locked || !pw) return;
    if (team) { const p = localProblem(local); if (p) { setErr(p); return; } }
    setBusy(true);
    setErr('');
    try {
      const r = team ? await api('api_staff_login', local + '@' + STAFF_DOMAIN, pw) : await api('api_login', pw);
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
      setErr(m && /not set up|Storage not connected|database limit/.test(m) ? m : 'Could not reach the server. Try again.');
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

        {/* Team / trainer sign-in: kept small, below the booking button. */}
        <div className="auth-or" aria-hidden="true"><span>{team ? 'Leadrat team' : 'Master admin'}</span></div>

        {team && (
          <>
            <label className="f auth-sm-label" htmlFor="lem">Work email</label>
            <div className="sub-row auth-sm">
              <input id="lem" value={local} onChange={(e) => { setLocal(emailLocal(e.target.value).slice(0, 64)); setErr(''); }} placeholder="firstname.lastname"
                autoComplete="username" autoCapitalize="none" spellCheck="false" disabled={busy || locked} />
              <span className="sub-suffix" aria-hidden="true">@{STAFF_DOMAIN}</span>
            </div>
          </>
        )}

        <label className="f auth-sm-label" htmlFor="pw">{team ? 'Password' : 'Admin password'}</label>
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
          <EyeButton show={show} onClick={() => setShow((v) => !v)} />
        </div>

        <p className="err auth-sm-err" id="pwErr" role="alert">{locked ? `Too many attempts, try again in ${mins} minute${mins === 1 ? '' : 's'}.` : err}</p>

        <button className="btn auth-submit auth-sm-btn" type="submit" disabled={busy || locked || !pw || (team && !local)}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>

        <p className="auth-links">
          {team && <><a href="/team/signup">Create team account</a><span aria-hidden="true"> · </span></>}
          <button type="button" className="linkbtn" onClick={switchMode}>{team ? 'Use master admin password' : 'Sign in with team email'}</button>
        </p>
      </form>
    </AuthShell>
  );
}
