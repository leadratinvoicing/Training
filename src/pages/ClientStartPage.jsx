import { useEffect, useRef, useState } from 'react';
import AuthShell from '../components/AuthShell.jsx';
import PhoneField, { usePhone } from '../components/PhoneField.jsx';
import { api } from '../api.js';
import { getClient, saveClient, cleanSub, SUB_RE, emailProblem, emailSuggestion } from '../client.js';

/** "/book/start": the client enters their Leadrat subdomain, email and mobile number before booking. */
export default function ClientStartPage() {
  const saved = getClient();
  const [sub, setSub] = useState(saved ? saved.subdomain : '');
  const [email, setEmail] = useState(saved ? saved.email : '');
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const subRef = useRef(null);
  const phone = usePhone(saved ? saved.mobile : '', saved && saved.country);

  useEffect(() => { document.title = 'Your account · Leadrat Training'; subRef.current?.focus(); }, []);

  const suggestion = emailSuggestion(email);

  async function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    const s = cleanSub(sub), em = email.trim();
    const next = {};
    if (!s) next.sub = 'Enter your subdomain.';
    else if (!SUB_RE.test(s)) next.sub = 'Use only letters, numbers and hyphens (for example: sunrise-realty).';
    const ep = emailProblem(em);
    if (ep) next.email = ep;
    const ph = phone.check();
    setErrs(next);
    if (Object.keys(next).length || !ph) return;
    // The server also checks that the email's domain can receive mail.
    setBusy(true);
    try {
      const r = await api('api_email', em);
      if (r && !r.ok) { setErrs({ email: r.msg }); return; }
    } catch (x) { /* server unreachable: it checks again when booking */ } finally { setBusy(false); }
    saveClient({ subdomain: s, email: em, mobile: ph.number, country: ph.country });
    location.href = '/book';
  }

  return (
    <AuthShell>
      <form className="card auth-card start-card" onSubmit={onSubmit} noValidate>
        <div className="auth-badge" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.2-4 4.3-6 8-6s6.8 2 8 6" /></svg>
        </div>
        <h1>Your Leadrat account</h1>

        <label className="f" htmlFor="sub">Subdomain name</label>
        <div className={'sub-row' + (errs.sub ? ' bad' : '')}>
          <input id="sub" ref={subRef} value={sub} onChange={(e) => setSub(e.target.value.replace(/\s+/g, ''))} placeholder="yourcompany"
            autoComplete="off" autoCapitalize="none" spellCheck="false" maxLength={63} aria-invalid={!!errs.sub} aria-describedby="subErr" />
          <span className="sub-suffix" aria-hidden="true">.leadrat.com</span>
        </div>
        <p className="err" id="subErr" role="alert">{errs.sub}</p>

        <label className="f" htmlFor="em">Email ID</label>
        <input id="em" className="start-in" type="email" value={email} placeholder="name@company.com" autoComplete="email" maxLength={254}
          onChange={(e) => { setEmail(e.target.value.replace(/\s+/g, '')); setErrs((x) => ({ ...x, email: '' })); }}
          onBlur={() => { if (email.trim()) setErrs((x) => ({ ...x, email: emailProblem(email) })); }}
          aria-invalid={!!errs.email} aria-describedby="emErr" />
        <p className="err" id="emErr" role="alert">{errs.email}</p>
        {suggestion && (
          <p className="start-hint">Did you mean <button type="button" className="linkbtn" onClick={() => { setEmail(suggestion); setErrs((x) => ({ ...x, email: '' })); }}>{suggestion}</button>?</p>
        )}

        <PhoneField phone={phone} />

        <button className="btn pri auth-client" type="submit" disabled={busy}>{busy ? 'Checking…' : 'Continue to booking →'}</button>
        <a className="auth-back" href="/">← Back</a>
      </form>
    </AuthShell>
  );
}
