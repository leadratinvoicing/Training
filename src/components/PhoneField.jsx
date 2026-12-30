import { useMemo, useState } from 'react';
import { AsYouType, Metadata, getCountries, getCountryCallingCode, getExampleNumber, parsePhoneNumberFromString } from 'libphonenumber-js/mobile';
import examples from 'libphonenumber-js/mobile/examples';
import { mobileRules, orList, lengthText } from '../phone.js';

let names;
try { names = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) { names = null; }
export const countryName = (cc) => (names && names.of(cc)) || cc;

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

/**
 * Mobile number state for every country in libphonenumber's numbering-plan data (plus regulator rules
 * such as India's TRAI 6–9 start digit). The field only accepts digits a mobile number in the chosen
 * country can have, and check() validates the full number.
 * initial: a saved E.164 number (+919876543210) and/or a country code.
 */
export function usePhone(initial = '', initialCountry = 'IN') {
  const parsed = initial ? parsePhoneNumberFromString(initial) : null;
  const [country, setCountryRaw] = useState((parsed && parsed.country) || initialCountry || 'IN');
  // Only the national number's digits, without country code or trunk prefix (India: 10 digits).
  const [digits, setDigits] = useState(parsed ? parsed.nationalNumber : '');
  const [hint, setHint] = useState('');
  const [error, setError] = useState('');
  const [intl, setIntl] = useState(''); // a number being typed with + and country code, until its country is known

  const rules = useMemo(() => mobileRules(country), [country]);
  const example = useMemo(() => exampleFor(country), [country]);
  const shownOf = (d, cc = country) => new AsYouType(cc).input(d);

  function setCountry(cc) { setCountryRaw(cc); setDigits(''); setHint(''); setError(''); setIntl(''); }

  /** Keeps the field to what the selected country's numbering plan allows, as the person types. */
  function onInput(value) {
    const v = value.trim();
    setError('');
    // A number typed or pasted with its country code (+44…, 0044…): switch to that country once it's known.
    if (/^(\+|00)/.test(v)) {
      const raw = '+' + v.replace(/^00/, '').replace(/\D/g, '');
      const a = new AsYouType(); a.input(raw);
      // Shared codes (+1, +44, +7…) can't name a country until the number is complete: use the code's main country.
      const code = a.getCallingCode();
      const c = a.getCountry() || (code ? new Metadata().getCountryCodesForCallingCode(code)?.[0] : undefined), nn = a.getNationalNumber();
      if (c && nn) {
        const r = mobileRules(c);
        setCountryRaw(c); setIntl(''); setHint('');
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

  /** → { number: E.164, country } when valid, else null (and shows the reason under the field). */
  function check() {
    let msg = '';
    if (!digits) msg = 'Enter your mobile number.';
    else if (!rules.lengths.includes(digits.length)) msg = `Mobile numbers in ${countryName(country)} have ${lengthText(rules.lengths)}. You entered ${digits.length}.`;
    else {
      const p = parsePhoneNumberFromString(digits, country);
      if (!p || !p.isValid() || !rules.fits(digits)) msg = `This isn't a valid mobile number in ${countryName(country)}${example ? ` (for example ${example})` : ''}.`;
      // Countries sharing a dialling code (e.g. Canada on +1): use the number's real country.
      else { setError(''); return { number: p.number, country: p.country || country }; }
    }
    setError(msg);
    return null;
  }

  return {
    country, setCountry, digits, rules, example, hint, error, setError, onInput, check,
    shown: intl || (digits ? shownOf(digits) : ''),
    rulesText: `${countryName(country)}: ${lengthText(rules.lengths)}, starting with ${orList(rules.starts)}`,
  };
}

/** The country picker + number input + messages for a usePhone() state. */
export default function PhoneField({ phone, id = 'ph', label = 'Mobile number' }) {
  const countries = useMemo(countryList, []);
  const { country, rules, example, shown, hint, error, rulesText } = phone;
  return (
    <>
      <label className="f" htmlFor={id}>{label}</label>
      <div className={'ph-row' + (error ? ' bad' : '')}>
        <div className="ph-cc">
          <span aria-hidden="true"><small>{country}</small> {rules.dial} ▾</span>
          <select aria-label="Country code" value={country} onChange={(e) => phone.setCountry(e.target.value)}>
            {countries.map((c) => <option key={c.cc} value={c.cc}>{c.name} (+{c.code})</option>)}
          </select>
        </div>
        <input id={id} type="tel" inputMode="numeric" value={shown} onChange={(e) => phone.onInput(e.target.value)} placeholder={example}
          autoComplete="tel-national" maxLength={rules.max + 8} aria-invalid={!!error} aria-describedby={id + 'Err ' + id + 'Rules'} />
      </div>
      <p className="err" id={id + 'Err'} role="alert">{error || hint}</p>
      <p className="start-hint" id={id + 'Rules'}>{rulesText}</p>
    </>
  );
}
