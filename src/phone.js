// Mobile-number rules per country, from libphonenumber's metadata (Google's numbering-plan data).
// For each country it gives: the allowed number of digits (without the country code), the digits a
// mobile number may start with, and whether digits typed so far can still become a valid mobile number.
import { Metadata, getCountries, getCountryCallingCode } from 'libphonenumber-js/mobile';

/* National regulator rules applied on top of the metadata. India (TRAI / DoT National Numbering Plan):
   10-digit mobile numbers start with 6, 7, 8 or 9. */
const REGULATOR_START = { IN: /^[6-9]/ };

/* A tiny matcher for the metadata's number patterns (digits, [classes], \d, (?:groups), |, ?, *, +, {n,m}).
   It answers "is this a prefix of some number the pattern accepts?", which a normal RegExp can't. */
function parse(src) {
  let i = 0;
  function alt() { const a = [cat()]; while (src[i] === '|') { i++; a.push(cat()); } return a.length === 1 ? a[0] : { t: 'alt', a }; }
  function cat() { const a = []; while (i < src.length && src[i] !== '|' && src[i] !== ')') a.push(rep(atom())); return { t: 'cat', a }; }
  function atom() {
    const c = src[i];
    if (c === '(') { i += src.startsWith('(?:', i) ? 3 : 1; const n = alt(); i++; return n; }
    if (c === '[') {
      i++; const s = new Set();
      while (src[i] !== ']') {
        if (src[i] === '\\' && src[i + 1] === 'd') { for (let d = 0; d < 10; d++) s.add(String(d)); i += 2; continue; }
        const a = src[i++];
        if (src[i] === '-' && src[i + 1] !== ']') { const b = src[i + 1]; i += 2; for (let d = +a; d <= +b; d++) s.add(String(d)); } else s.add(a);
      }
      i++; return { t: 'set', s };
    }
    if (c === '\\' && src[i + 1] === 'd') { i += 2; return { t: 'set', s: new Set('0123456789') }; }
    i++; return { t: 'set', s: new Set([c]) };
  }
  function rep(n) {
    const c = src[i];
    if (c === '?') { i++; return { t: 'rep', n, min: 0, max: 1 }; }
    if (c === '*') { i++; return { t: 'rep', n, min: 0, max: 99 }; }
    if (c === '+') { i++; return { t: 'rep', n, min: 1, max: 99 }; }
    if (c === '{') { const j = src.indexOf('}', i); const [a, b] = src.slice(i + 1, j).split(','); i = j + 1; return { t: 'rep', n, min: +a, max: b === undefined ? +a : b === '' ? 99 : +b }; }
    return n;
  }
  return alt();
}
function canStart(node, s) {
  // m(node, i, k): can node match from position i, then continuation k? Running out of input counts as success.
  function m(n, i, k) {
    if (i === s.length) return true;
    if (n.t === 'set') return n.s.has(s[i]) && k(i + 1);
    if (n.t === 'alt') return n.a.some((x) => m(x, i, k));
    if (n.t === 'cat') { const go = (j, p) => (p === n.a.length ? k(j) : m(n.a[p], j, (q) => go(q, p + 1))); return go(i, 0); }
    const tryRep = (c, j) => (c >= n.min && k(j)) || (c < n.max && m(n.n, j, (q) => q > j && tryRep(c + 1, q)));
    return tryRep(0, i);
  }
  return m(node, 0, (j) => j === s.length);
}

function planOf(cc) {
  const md = new Metadata();
  md.selectNumberingPlan(cc);
  const np = md.numberingPlan, type = np.type && np.type('MOBILE');
  const lengths = type && type.possibleLengths && type.possibleLengths().length ? type.possibleLengths() : np.possibleLengths();
  const pat = type && type.pattern() ? type.pattern() : np.nationalNumberPattern();
  return { lengths, ast: parse(pat), prefix: np.nationalPrefix() || '' };
}

const cache = new Map();
/** Rules for one country: { cc, dial, lengths: [10], max: 10, prefix: '0', starts: ['6','7','8','9'], fits(digits) }.
 *  Countries that share a dialling code (for example +1: US, Canada, Puerto Rico; +44: UK, Guernsey,
 *  Jersey, Isle of Man) accept each other's numbers; the page then switches to the right country. */
export function mobileRules(cc) {
  if (cache.has(cc)) return cache.get(cc);
  const code = getCountryCallingCode(cc);
  const own = planOf(cc);
  const plans = [own, ...getCountries().filter((c) => c !== cc && getCountryCallingCode(c) === code).map(planOf)];
  const reg = REGULATOR_START[cc];
  const lengths = [...new Set(plans.flatMap((p) => p.lengths))].sort((a, b) => a - b);
  const fits = (digits) => (!reg || reg.test(digits)) && plans.some((p) => canStart(p.ast, digits));
  const r = { cc, dial: '+' + code, lengths, max: lengths[lengths.length - 1], prefix: own.prefix, fits };
  r.starts = '0123456789'.split('').filter((d) => fits(d));
  cache.set(cc, r);
  return r;
}

/** "6, 7, 8 or 9" */
export function orList(a) { return a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' or ' + a[a.length - 1]; }
/** "10 digits" or "10 or 11 digits" */
export function lengthText(lengths) { return orList(lengths.map(String)) + ' digits'; }
