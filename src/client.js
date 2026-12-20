// The client's account details, entered on /book/start before booking: Leadrat subdomain, email and
// mobile number (E.164, for example +919876543210). Kept on this device only; sent with each booking.
const KEY = 'lr_client';

export function getClient() {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (c && c.subdomain && c.email && c.mobile) return c;
  } catch (e) { /* storage blocked */ }
  return null;
}

export function saveClient(c) {
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* storage blocked */ }
}

/** "Sunrise", "sunrise.leadrat.com" or "https://sunrise.leadrat.com/x" → "sunrise". */
export function cleanSub(v) {
  return String(v || '').trim().toLowerCase().replace(/^https?:\/\//, '').split(/[/?#]/)[0].replace(/\.leadrat\.com\.?$/, '');
}
export const SUB_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/* ---------- email ----------
   Same rules as the server (api/_lib/core.js, emailProblem): standard address format (RFC 5321/5322
   limits, no quotes or IP addresses), a real top-level domain, and a hint for common misspellings. */
const LOCAL_RE = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const TLD_RE = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;

/** '' if the address is acceptable, otherwise what's wrong with it. */
export function emailProblem(v) {
  const e = String(v || '').trim();
  if (!e) return 'Enter your email address.';
  if (/\s/.test(e)) return 'An email address can\'t contain spaces.';
  const at = e.lastIndexOf('@');
  if (at < 1 || e.indexOf('@') !== at || at === e.length - 1) return 'Enter an email address like name@company.com.';
  const local = e.slice(0, at), domain = e.slice(at + 1).toLowerCase();
  if (e.length > 254 || local.length > 64) return 'This email address is too long.';
  if (!LOCAL_RE.test(local)) return 'The part before @ has a character that isn\'t allowed, or a dot at the start, end or twice in a row.';
  const labels = domain.split('.');
  if (labels.length < 2 || !labels.every((l) => LABEL_RE.test(l))) return 'The part after @ isn\'t a valid domain (for example company.com).';
  if (!TLD_RE.test(labels[labels.length - 1])) return 'The domain ending (like .com or .in) isn\'t valid.';
  return '';
}

const COMMON = ['gmail.com', 'yahoo.com', 'yahoo.co.in', 'outlook.com', 'hotmail.com', 'live.com', 'icloud.com', 'rediffmail.com', 'protonmail.com', 'zoho.com', 'aol.com'];
function dist(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
/** "name@gmial.com" → "name@gmail.com"; '' when there's nothing to suggest. */
export function emailSuggestion(v) {
  const e = String(v || '').trim(), at = e.lastIndexOf('@');
  if (at < 1) return '';
  const domain = e.slice(at + 1).toLowerCase();
  if (!domain || COMMON.includes(domain)) return '';
  let best = '', bd = 3;
  for (const c of COMMON) { const d = dist(domain, c); if (d < bd) { bd = d; best = c; } }
  return best && bd <= 2 ? e.slice(0, at + 1) + best : '';
}
