import { useEffect, useMemo, useRef, useState } from 'react';
import { AsYouType, Metadata, getCountries, getCountryCallingCode, getExampleNumber, parsePhoneNumberFromString } from 'libphonenumber-js/mobile';
import examples from 'libphonenumber-js/mobile/examples';
import AuthShell from '../components/AuthShell.jsx';
import { api } from '../api.js';
import { getClient, saveClient, cleanSub, SUB_RE, emailProblem, emailSuggestion } from '../client.js';
import { mobileRules, orList, lengthText } from '../phone.js';

let names;
try { names = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) { names = null; }
const countryName = (cc) => (names && names.of(cc)) || cc;

/** Every country with its dialling code, India first, then by name. */
function countryList() {
  const all = getCountries().map((cc) => ({ cc, name: countryName(cc), code: getCountryCallingCode(cc) }));
  all.sort((a, b) => a.name.localeCompare(b.name));
  const i = all.findIndex((c) => c.cc === 'IN');
  return i > 0 ? [all[i], ...all.slice(0, i), ...all.slice(i + 1)] : all;
}

/** National example without the trunk prefix, e.g. "81234 56789" for India, "7400 123456" for the UK. */
function exampleFor(cc) {
  const e = getExampleNumber(cc, examples);
  return e ? new AsYouType(cc).input(e.nationalNumber) : '';
}

/** "/book/start": the client enters their Leadrat subdomain, email and mobile number before booking. */
export default function ClientStartPage() {
  const saved = getClient();
  const countries = useMemo(countryList, []);
  const [sub, setSub] = useState(saved ? saved.subdomain : '');
  const [email, setEmail] = useState(saved ? saved.email : '');
  const [country, setCountry] = useState(() => {
    const p = saved && parsePhoneNumberFromString(saved.mobile);
    return (p && p.country) || (saved && saved.country) || 'IN';
  });
  // Only the national number's digits, without country code or trunk prefix (India: 10 digits).
  const [digits, setDigits] = useState(() => { const p = saved && parsePhoneNumberFromString(saved.mobile); return p ? p.nationalNumber : ''; });
  const [errs, setErrs] = useState({});
  const [hint, setHint] = useState('');
  const [intl, setIntl] = useState(''); // a number being typed with + and country code, until its country is known
  const [busy, setBusy] = useState(false);
  const subRef = useRef(null);

  useEffect(() => { document.title = 'Your account · Leadrat Training'; subRef.current?.focus(); }, []);

  const rules = useMemo(() => mobileRules(country), [country]);
  const example = useMemo(() => exampleFor(country), [country]);
  const shown = intl || (digits ? new AsYouType(country).input(digits) : '');
  const rulesText = `${countryName(country)}: ${lengthText(rules.lengths)}, starting with ${orList(rules.starts)}`;
  const suggestion = emailSuggestion(email);

  /** Keeps the field to what the selected country's numbering plan allows, as the client types. */
  function onPhone(value) {
    const v = value.trim();
    setErrs((x) => ({ ...x, phone: '' }));
    // A number typed or pasted with its country code (+44…, 0044…): switch to that country once it's known.
    if (/^(\+|00)/.test(v)) {
      const raw = '+' + v.replace(/^00/, '').replace(/\D/g, '');
      const a = new AsYouType(); a.input(raw);
      // Shared codes (+1, +44, +7…) can't name a country until the number is complete: use the code's main country.
      const code = a.getCallingCode();
      const c = a.getCountry() || (code ? new Metadata().getCountryCodesForCallingCode(code)?.[0] : undefined), nn = a.getNationalNumber();
      if (c && nn) {
        const r = mobileRules(c);
        setCountry(c); setIntl(''); setHint('');
        setDigits(r.fits(nn) ? nn.slice(0, r.max) : '');
        if (!r.fits(nn)) setHint(`Mobile numbers in ${countryName(c)} start with ${orList(r.starts)}.`);
        return;
      }
      setIntl(raw.slice(0, 8)); setHint(''); // still typing the country code
      return;
    }
    setIntl('');
    let d = v.replace(/\D/g, '');
    // Drop a trunk prefix typed out of habit (India/UK "0", US "1"): it isn't part of the mobile number.
    while (d && rules.prefix && d.startsWith(rules.prefix) && !rules.fits(d)) d = d.slice(rules.prefix.length);
    if (d.length > rules.max) { d = d.slice(0, rules.max); setHint(`Mobile numbers in ${countryName(country)} have ${lengthText(rules.lengths)}.`); }
    else setHint('');
    if (d && !rules.fits(d)) {
      setHint(!rules.fits(d[0])
        ? `Mobile numbers in ${countryName(country)} start with ${orList(rules.starts)}.`
        : `${shownOf(d)} doesn't match a mobile number in ${countryName(country)}.`);
      return; // keep the last acceptable digits
    }
    setDigits(d);
  }
  const shownOf = (d) => new AsYouType(country).input(d);

  async function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    const s = cleanSub(sub), em = email.trim();
    const next = {};
    if (!s) next.sub = 'Enter your subdomain.';
    else if (!SUB_RE.test(s)) next.sub = 'Use only letters, numbers and hyphens (for example: sunrise-realty).';
    const ep = emailProblem(em);
    if (ep) next.email = ep;
    let p = null, cc = country;
    if (!digits) next.phone = 'Enter your mobile number.';
    else if (!rules.lengths.includes(digits.length)) next.phone = `Mobile numbers in ${countryName(country)} have ${lengthText(rules.lengths)}. You entered ${digits.length}.`;
    else {
      p = parsePhoneNumberFromString(digits, country);
      if (!p || !p.isValid() || !rules.fits(digits)) next.phone = `This isn't a valid mobile number in ${countryName(country)}${example ? ` (for example ${example})` : ''}.`;
      else if (p.country && p.country !== country) cc = p.country; // shares the dialling code (e.g. Canada on +1): use the right country
    }
    setErrs(next);
    if (Object.keys(next).length) return;
    // The server also checks that the email's domain can receive mail.
    setBusy(true);
    try {
      const r = await api('api_email', em);
      if (r && !r.ok) { setErrs({ email: r.msg }); return; }
    } catch (x) { /* server unreachable: it checks again when booking */ } finally { setBusy(false); }
    saveClient({ subdomain: s, email: em, mobile: p.number, country: cc });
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

        <label className="f" htmlFor="ph">Mobile number</label>
        <div className={'ph-row' + (errs.phone ? ' bad' : '')}>
          <div className="ph-cc">
            <span aria-hidden="true"><small>{country}</small> {rules.dial} ▾</span>
            <select aria-label="Country code" value={country} onChange={(e) => { setCountry(e.target.value); setDigits(''); setHint(''); setErrs((x) => ({ ...x, phone: '' })); }}>
              {countries.map((c) => <option key={c.cc} value={c.cc}>{c.name} (+{c.code})</option>)}
            </select>
          </div>
          <input id="ph" type="tel" inputMode="numeric" value={shown} onChange={(e) => onPhone(e.target.value)} placeholder={example}
            autoComplete="tel-national" maxLength={rules.max + 8} aria-invalid={!!errs.phone} aria-describedby="phErr phRules" />
        </div>
        <p className="err" id="phErr" role="alert">{errs.phone || hint}</p>
        <p className="start-hint" id="phRules">{rulesText}</p>

        <button className="btn pri auth-client" type="submit" disabled={busy}>{busy ? 'Checking…' : 'Continue to booking →'}</button>
        <a className="auth-back" href="/">← Back</a>
      </form>
    </AuthShell>
  );
}
