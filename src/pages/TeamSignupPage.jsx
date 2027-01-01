import { useEffect, useRef, useState } from 'react';
import AuthShell from '../components/AuthShell.jsx';
import PhoneField, { usePhone } from '../components/PhoneField.jsx';
import EyeButton from '../components/EyeButton.jsx';
import { api } from '../api.js';
import { saveSession } from '../session.js';
import { STAFF_DOMAIN, emailLocal, localProblem } from '../staff.js';

const NAME_RE = /^\p{L}[\p{L}\p{M}' .-]{0,39}$/u;

function nameProblem(v, which) {
  if (!v) return `Enter your ${which} name.`;
  return NAME_RE.test(v) ? '' : 'Use letters only (spaces, hyphens and apostrophes are fine).';
}
function pwProblem(pw) {
  if (pw.length < 8) return 'Use at least 8 characters.';
  if (pw.length > 64) return 'Use at most 64 characters.';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Include at least one letter and one number.';
  return '';
}


/** "/team/signup": Leadrat team members create an account and go straight to the dashboard as a Trainer. */
export default function TeamSignupPage() {
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [local, setLocal] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [errs, setErrs] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const phone = usePhone('', 'IN');
  const firstRef = useRef(null);

  useEffect(() => { document.title = 'Create team account · Leadrat Training'; firstRef.current?.focus(); }, []);
  const clear = (k) => setErrs((x) => ({ ...x, [k]: '' }));
  const tidy = (v) => v.replace(/\s+/g, ' ').replace(/^\s/, '');

  async function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    const f = first.trim(), l = last.trim();
    const next = {};
    const a = nameProblem(f, 'first'); if (a) next.first = a;
    const b = nameProblem(l, 'last'); if (b) next.last = b;
    const c = localProblem(local); if (c) next.email = c;
    const d = pwProblem(pw); if (d) next.pw = d;
    if (!d && pw !== pw2) next.pw2 = 'The passwords don\u2019t match.';
    const ph = phone.check();
    setErrs(next); setMsg('');
    if (Object.keys(next).length || !ph) return;
    setBusy(true);
    try {
      const r = await api('api_staff_signup', { first: f, last: l, email: local + '@' + STAFF_DOMAIN, mobile: ph.number, password: pw });
      if (r && r.ok && r.token) { saveSession(r); location.replace('/admin'); return; }
      if (r && r.ok) { setDone(r.email); return; }
      const ex = (r && r.errs) || {};
      setErrs({ first: ex.first, last: ex.last, email: ex.email, pw: ex.password });
      if (ex.mobile) phone.setError(ex.mobile);
      setMsg((r && r.msg) || '');
    } catch (x) {
      setMsg(x && /database limit/.test(x.message || '') ? x.message : 'Could not reach the server. Try again.');
    } finally { setBusy(false); }
  }

  if (done) {
    return (
      <AuthShell>
        <section className="card auth-card team-done" aria-live="polite">
          <div className="auth-badge ok" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </div>
          <h1>Account approved</h1>
          <p className="mut">Your account <b>{done}</b> is ready. Sign in with your email and password.</p>
          <a className="btn pri auth-client" href="/">Sign in</a>
        </section>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <form className="card auth-card start-card team-card" onSubmit={onSubmit} noValidate>
        <div className="auth-badge" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.9-3.4 3.5-5.2 6.5-5.2s5.6 1.8 6.5 5.2" /><path d="M19 8v6M16 11h6" /></svg>
        </div>
        <h1>Create team account</h1>
        <p className="mut team-sub">For the Leadrat internal team.</p>

        <div className="name2">
          <div>
            <label className="f" htmlFor="fn">First name</label>
            <input id="fn" ref={firstRef} className="start-in" value={first} maxLength={40} autoComplete="given-name"
              onChange={(e) => { setFirst(tidy(e.target.value)); clear('first'); }} aria-invalid={!!errs.first} aria-describedby="fnErr" />
            <p className="err" id="fnErr" role="alert">{errs.first}</p>
          </div>
          <div>
            <label className="f" htmlFor="ln">Last name</label>
            <input id="ln" className="start-in" value={last} maxLength={40} autoComplete="family-name"
              onChange={(e) => { setLast(tidy(e.target.value)); clear('last'); }} aria-invalid={!!errs.last} aria-describedby="lnErr" />
            <p className="err" id="lnErr" role="alert">{errs.last}</p>
          </div>
        </div>

        <label className="f" htmlFor="tem">Work email</label>
        <div className={'sub-row' + (errs.email ? ' bad' : '')}>
          <input id="tem" value={local} onChange={(e) => { setLocal(emailLocal(e.target.value).slice(0, 64)); clear('email'); }} placeholder="firstname.lastname"
            autoComplete="username" autoCapitalize="none" spellCheck="false" aria-invalid={!!errs.email} aria-describedby="temErr" />
          <span className="sub-suffix" aria-hidden="true">@{STAFF_DOMAIN}</span>
        </div>
        <p className="err" id="temErr" role="alert">{errs.email}</p>

        <PhoneField phone={phone} id="tph" />

        <label className="f" htmlFor="tpw">Password</label>
        <div className="pw-row">
          <input id="tpw" type={show ? 'text' : 'password'} value={pw} maxLength={64} autoComplete="new-password"
            onChange={(e) => { setPw(e.target.value); clear('pw'); }} aria-invalid={!!errs.pw} aria-describedby="tpwErr tpwHint" />
          <EyeButton show={show} onClick={() => setShow((v) => !v)} />
        </div>
        <p className="err" id="tpwErr" role="alert">{errs.pw}</p>
        <p className="start-hint" id="tpwHint">At least 8 characters, with a letter and a number.</p>

        <label className="f" htmlFor="tpw2">Confirm password</label>
        <div className="pw-row">
          <input id="tpw2" type={show ? 'text' : 'password'} value={pw2} maxLength={64} autoComplete="new-password"
            onChange={(e) => { setPw2(e.target.value); clear('pw2'); }} aria-invalid={!!errs.pw2} aria-describedby="tpw2Err" />
        </div>
        <p className="err" id="tpw2Err" role="alert">{errs.pw2}</p>

        {msg && <p className="err" role="alert">{msg}</p>}
        <button className="btn pri auth-client" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
        <a className="auth-back" href="/">← Back to sign in</a>
      </form>
    </AuthShell>
  );
}
