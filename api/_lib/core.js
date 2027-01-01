/**
 * Leadrat Client Onboarding & Training: server logic.
 * createCore(store) works on a plain data object
 *   D = { sessions: [...], bookings: [...], certificates: [...], documents: [...], settings: { academyUrl, seeded } }
 * through a store with two methods:
 *   read()        → D (a fresh copy)
 *   transact(fn)  → runs fn(D) atomically and saves whatever fn changed in D
 * The Firestore store (firestore.js) runs every transact() as a Firestore transaction,
 * so seats are re-checked and written atomically and can never be double-booked.
 */

import { createHash, createHmac, timingSafeEqual, scryptSync, randomBytes } from 'node:crypto';
import { parsePhoneNumberFromString } from 'libphonenumber-js/mobile';
import { promises as dns } from 'node:dns';

const TZ = 'Asia/Kolkata';
const SESSION_HOURS = 12;
const LOGIN_DELAY_MS = 800; // slows down password guessing
/* Trainings a booking can be for. ra / ru are the open "pool" refresher trainings. */
const TRACKS = ['p1', 'p2', 'p3', 'user', 'ra', 'ru'];
/* Dedicated (private) trainings: the client asks, a trainer reviews and confirms the date and time. */
const DEDICATED = { da: { min: 5, grp: 'admin', dur: 120 }, du: { min: 10, grp: 'user', dur: 45 } };
/* Bookings that hold a date: requests under review and declined ones don't. */
const holdsDate = (b) => !['cancelled', 'requested', 'declined'].includes(b.status);
const PARTS = ['p1', 'p2', 'p3'];
const POOL = ['ra', 'ru'];
/* A session is for one training, or 'admin': an Admin Training slot whose part is set by its first booking. */
const SESSION_TRACKS = [...TRACKS, 'admin'];
const MAXSEATS = { p1: 5, p2: 5, p3: 5, admin: 5, user: 10, ra: 5, ru: 10 };
const DUR = { p1: 90, p2: 90, p3: 120, admin: 120, user: 45, ra: 60, ru: 60 };
const PART_NAME = { p1: 'Admin Training Part 1', p2: 'Admin Training Part 2', p3: 'Admin Training Part 3' };
const LANGS = ['English', 'Hindi', 'Marathi', 'Kannada'];

/* ---------------- small utils ---------------- */

function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function nowHM() {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const g = (t) => p.find((x) => x.type === t).value;
  return g('hour') + ':' + g('minute');
}
function istDay(ms) { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms)); }
function addD(s, n) { const p = s.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10); }
function past(d, t) { const td = today(); return d < td || (d === td && t <= nowHM()); }
function rid(prefix, n) { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)]; return prefix + s; }
function validTok(t) { return typeof t === 'string' && /^[A-Za-z0-9]{24}$/.test(t); }

/* ---------------- trainer (admin) sessions ----------------
   Signing in with ADMIN_PASSWORD returns a signed session token that expires after SESSION_HOURS.
   The browser keeps only that token, never the password. Changing ADMIN_PASSWORD (or the optional
   ADMIN_SESSION_SECRET) signs every trainer out. */
function sha(v) { return createHash('sha256').update(String(v)).digest(); }
function safeEq(a, b) { return timingSafeEqual(sha(a), sha(b)); }
function sessionKey() {
  const pw = process.env.ADMIN_PASSWORD || '', sec = process.env.ADMIN_SESSION_SECRET || '';
  return pw || sec ? sha('lr-admin|' + sec + '|' + pw) : null;
}
function sign(body) { return createHmac('sha256', sessionKey()).update(body).digest('base64url'); }
function checkPassword(pw) { const real = process.env.ADMIN_PASSWORD; return !!pw && !!real && safeEq(pw, real); }
/** who: {r:'admin'} for the master password, {r:'staff', uid, v} for a Leadrat team account. */
function issueSession(who) {
  const exp = Date.now() + SESSION_HOURS * 3600 * 1000;
  const body = Buffer.from(JSON.stringify(Object.assign({ r: 'admin' }, who, { exp }))).toString('base64url');
  return { token: body + '.' + sign(body), exp };
}
/** The signed token's contents, or null if it is forged or expired. */
function readToken(tok) {
  if (!sessionKey() || typeof tok !== 'string' || tok.length > 400) return null;
  const i = tok.indexOf('.'); if (i < 1) return null;
  const body = tok.slice(0, i), sig = tok.slice(i + 1);
  if (!safeEq(sig, sign(body))) return null;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); return (p.r === 'admin' || p.r === 'staff') && +p.exp > Date.now() ? p : null; } catch (e) { return null; }
}

/* ---------------- Leadrat team accounts, roles and permissions ----------------
   Team members sign up with a @leadrat.com email. The account is approved at once, signed in, and
   gets the Trainer role by default. Someone with the manage_users permission can change it later.
   Signing in with ADMIN_PASSWORD is the built-in Super Admin, used to assign the first roles.
   (Accounts saved as 'pending' by an earlier version are treated the same: approved, no role yet.)
   A team member's role and status are looked up on every request, so a role change, disabling or
   removal takes effect at once. Resetting a password signs that person out everywhere. */
const STAFF_DOMAIN = 'leadrat.com';
const PERMS = {
  view_dashboard: 'Open the admin dashboard and see bookings, accounts and requests',
  manage_sessions: 'Create, edit and delete training sessions',
  manage_bookings: 'Edit, reschedule and cancel bookings; confirm or decline dedicated training requests',
  manage_certificates: 'Issue and revoke certificates',
  manage_content: 'Edit the academy link, training documents and Insta Help articles',
  manage_users: 'Approve sign-ups, manage team members and edit roles',
};
const PERM_KEYS = Object.keys(PERMS);
const SUPER_ROLE = 'super';
const DEFAULT_ROLE = 'trainer'; // every new sign-up starts as a Trainer
const DEFAULT_ROLES = [
  { id: SUPER_ROLE, name: 'Super Admin', perms: PERM_KEYS, builtin: true },
  { id: 'trainer', name: 'Trainer', perms: ['view_dashboard', 'manage_sessions', 'manage_bookings', 'manage_certificates'] },
  { id: 'content', name: 'Content Editor', perms: ['view_dashboard', 'manage_content'] },
  { id: 'viewer', name: 'Viewer', perms: ['view_dashboard'] },
];
/* The permission each admin action needs. Actions not listed here are refused. */
const ACTION_PERM = {
  saveSession: 'manage_sessions', updateSession: 'manage_sessions', deleteSession: 'manage_sessions',
  updateBooking: 'manage_bookings', slotInfo: 'manage_bookings', releaseSeat: 'manage_bookings', reschedule: 'manage_bookings', confirmRequest: 'manage_bookings', declineRequest: 'manage_bookings',
  upsertCert: 'manage_certificates',
  setConfig: 'manage_content', docLink: 'manage_content', docChunk: 'manage_content', docFinish: 'manage_content', docDelete: 'manage_content', helpSave: 'manage_content', helpDelete: 'manage_content',
  staffApprove: 'manage_users', staffReject: 'manage_users', staffUpdate: 'manage_users', staffRemove: 'manage_users', staffReset: 'manage_users', roleSave: 'manage_users', roleDelete: 'manage_users',
  myPassword: '', // any signed-in team member, even before a role is assigned
};
function rolesOf(D) {
  const saved = Array.isArray(D.settings.roles) ? D.settings.roles : DEFAULT_ROLES.slice(1);
  // Super Admin is built in and always has every permission.
  return [DEFAULT_ROLES[0], ...saved.filter((r) => r && r.id !== SUPER_ROLE).map((r) => ({ id: String(r.id), name: String(r.name), perms: PERM_KEYS.filter((k) => (r.perms || []).includes(k)) }))];
}
/** Who is signed in: the master-password Super Admin, an active team member, or null. */
function principal(D, tok) {
  const p = readToken(tok);
  if (!p) return null;
  if (p.r === 'admin') return { kind: 'super', uid: '', name: 'Super Admin (master password)', role: 'Super Admin', roleId: SUPER_ROLE, perms: PERM_KEYS.slice() };
  const s = (D.staff || []).find((x) => x.id === p.uid);
  if (!s || s.status === 'disabled' || (+s.pwv || 0) !== (+p.v || 0)) return null;
  const roles = rolesOf(D);
  const role = roles.find((r) => r.id === (s.role || DEFAULT_ROLE)) || roles.find((r) => r.id === DEFAULT_ROLE);
  const base = { kind: 'staff', uid: s.id, name: (s.first + ' ' + s.last).trim(), email: s.email };
  // Signed in, but no role yet: no permissions until an admin assigns one.
  if (!role) return Object.assign(base, { role: 'No role yet', roleId: '', perms: [] });
  return Object.assign(base, { role: role.name, roleId: role.id, perms: role.perms.slice() });
}
const can = (me, perm) => !!me && me.perms.includes(perm);
function staffOut(s) {
  return { id: s.id, first: s.first, last: s.last, email: s.email, mobile: s.mobile, country: s.country || '', status: s.status, role: s.role || DEFAULT_ROLE, at: s.at, approvedAt: s.approvedAt || '', approvedBy: s.approvedBy || '', lastLogin: s.lastLogin || '' };
}
function hashPw(pw) { const salt = randomBytes(16).toString('hex'); return 's1$' + salt + '$' + scryptSync(String(pw), salt, 64).toString('hex'); }
function checkPw(pw, stored) {
  const [v, salt, h] = String(stored || '').split('$');
  if (v !== 's1' || !salt || !h || h.length !== 128) { scryptSync('x', 'pad', 64); return false; }
  return timingSafeEqual(scryptSync(String(pw || '').slice(0, 200), salt, 64), Buffer.from(h, 'hex'));
}
function pwProblem(pw) {
  pw = String(pw || '');
  if (pw.length < 8) return 'Use at least 8 characters for the password.';
  if (pw.length > 64) return 'Use at most 64 characters for the password.';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'The password needs at least one letter and one number.';
  return '';
}
const NAME_RE = /^\p{L}[\p{L}\p{M}' .-]{0,39}$/u;
/** "priya.shah" or "priya.shah@leadrat.com" → "priya.shah@leadrat.com"; anything else → ''. */
function staffEmail(v) {
  v = String(v || '').trim().toLowerCase().slice(0, 120);
  if (v.includes('@')) { if (!v.endsWith('@' + STAFF_DOMAIN)) return ''; v = v.slice(0, -(STAFF_DOMAIN.length + 1)); }
  if (!/^[a-z0-9](?:[a-z0-9._+-]{0,62}[a-z0-9])?$/.test(v) || v.includes('..')) return '';
  return v + '@' + STAFF_DOMAIN;
}
/** A one-time password a manager hands over after a reset: 'Lr' + 10 random characters + a digit. */
function tempPassword() { const a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = randomBytes(11); let t = 'Lr'; for (let k = 0; k < 10; k++) t += a[b[k] % a.length]; return t + (b[10] % 10); }
const SESSION_EXPIRED = 'Your trainer session has expired. Please sign in again.';

/* Brute-force protection: failed sign-ins are counted per client IP (stored hashed).
   LOGIN_MAX_FAILS failures within LOGIN_WINDOW_MS lock that IP out for LOGIN_LOCK_MS. */
const LOGIN_MAX_FAILS = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LOCK_MS = 15 * 60 * 1000;
function ipKey(ip) { return createHash('sha256').update('lr-ip|' + String(ip || 'unknown')).digest('hex').slice(0, 40); }
/** Counts a failure for key (store.attempts); returns the lock time once it reaches max failures. */
async function noteFail(att, key, max, windowMs, lockMs) {
  const now = Date.now();
  let rec = att ? (await att.get(key)) || null : null;
  if (!rec || now - (+rec.first || 0) > windowMs || +rec.lockedUntil) rec = { fails: 0, first: now, lockedUntil: 0 };
  rec.fails += 1;
  if (rec.fails >= max) rec.lockedUntil = now + lockMs;
  if (att) await att.set(key, rec);
  return rec;
}
async function lockedUntil(att, key) { const rec = att ? (await att.get(key)) || null : null; return rec && +rec.lockedUntil > Date.now() ? +rec.lockedUntil : 0; }
function lockMsg(until) { const m = Math.max(1, Math.ceil((until - Date.now()) / 60000)); return 'Too many attempts, try again in ' + m + ' minute' + (m === 1 ? '' : 's') + '.'; }
function seatsOf(b) { return String(b.seats || '').split(',').map(Number).filter((n) => n > 0); }

/* ---------------- tenant rules ----------------
   A tenant is the client's Leadrat CRM subdomain (the "sunrise" in sunrise.leadrat.com), which clients
   enter before booking. Older bookings made before the subdomain was asked for fall back to the
   company name, normalised so "Sunrise Realty Pvt. Ltd." and "sunrise realty" match.
   Rule 1: a tenant can't have Admin Training and User Training on the same date.
   Rule 2: after any booking, nobody from that tenant can book again for 7 days (counted from the
           moment the booking was made). Cancelled bookings don't count. Trainers can still
           reschedule bookings from the admin dashboard, which ignores these rules. */
const TENANT_LOCK_MS = 7 * 24 * 3600 * 1000;
const grpOf = (track) => (track === 'user' || track === 'ru' || track === 'du' ? 'user' : 'admin');
const GRP_NAME = { admin: 'Admin Training', user: 'User Training' };
const SUB_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
/** "Sunrise", "sunrise.leadrat.com" or "https://sunrise.leadrat.com/x" → "sunrise"; '' if not a valid subdomain. */
function cleanSub(v) {
  const s = String(v || '').trim().toLowerCase().replace(/^https?:\/\//, '').split(/[/?#]/)[0].replace(/\.leadrat\.com\.?$/, '');
  return SUB_RE.test(s) ? s : '';
}
/* Email: standard format (same rules as src/client.js), then the domain must be able to receive mail
   (an MX record, or an address record as the RFC 5321 fallback). If DNS is slow or unreachable the
   address is accepted, so a DNS hiccup never blocks a booking. */
const LOCAL_RE = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const TLD_RE = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;
function emailProblem(v) {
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
const mailDomains = new Map(); // domain → true/false, so repeat checks are instant
async function domainTakesMail(domain) {
  if (mailDomains.has(domain)) return mailDomains.get(domain);
  const timeout = new Promise((r) => setTimeout(() => r('timeout'), 3000));
  const look = (async () => {
    try {
      const mx = await dns.resolveMx(domain);
      if (mx.length) return mx.some((r) => r.exchange && r.exchange !== '.'); // "." is a null MX: the domain refuses mail
    } catch (e) { if (e.code !== 'ENODATA' && e.code !== 'ENOTFOUND') return 'unknown'; if (e.code === 'ENOTFOUND') return false; }
    try { return (await dns.resolve4(domain)).length > 0; } catch (e) { if (e.code === 'ENODATA' || e.code === 'ENOTFOUND') { try { return (await dns.resolve6(domain)).length > 0; } catch (x) { return false; } } return 'unknown'; }
  })();
  const r = await Promise.race([look, timeout]);
  if (r === true || r === false) mailDomains.set(domain, r);
  return r !== false;
}
/** '' if the email is acceptable (format + domain can receive mail), else the reason. */
async function checkEmail(v) {
  const p = emailProblem(v); if (p) return p;
  const domain = String(v).trim().split('@').pop().toLowerCase();
  return (await domainTakesMail(domain)) ? '' : 'The domain ' + domain + ' can\'t receive email. Check the part after @.';
}

/** Mobile number in E.164 ("+919876543210") if it is a valid mobile number for its country, else ''. */
function cleanMobile(v) {
  const p = parsePhoneNumberFromString(String(v || '').slice(0, 30));
  if (!p || !p.isValid()) return '';
  // India (TRAI / DoT numbering plan): 10-digit mobile numbers start with 6, 7, 8 or 9.
  if (p.country === 'IN' && !/^[6-9]\d{9}$/.test(p.nationalNumber)) return '';
  return p.number;
}
function companyKey(company) {
  return String(company || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(private|pvt|limited|ltd|llp|inc|co|company|corp|corporation)\b/g, ' ').replace(/\s+/g, '');
}
/** Tenant of a booking (or of { subdomain, company }): the subdomain, or the company name for older bookings. */
function tenantKey(b) { return b.subdomain ? 'sd:' + b.subdomain : (companyKey(b.company) ? 'co:' + companyKey(b.company) : ''); }
const tenantName = (b) => (b.subdomain ? b.subdomain + '.leadrat.com' : String(b.company || ''));
function fmtWhen(ms) {
  return new Intl.DateTimeFormat('en-IN', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(ms)) + ' IST';
}
function fmtDay(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(Date.UTC(y, m - 1, d)));
}
/** { company, last, lockUntil, dates: { 'YYYY-MM-DD': ['admin'|'user', ...] }, busy: ['YYYY-MM-DD', ...] } for the tenant of who
    ({ subdomain, company }), or null. busy: every date with a booking, pool refreshers included (one training per day). */
function tenantInfo(D, who, now = Date.now()) {
  const key = tenantKey(who);
  if (!key) return null;
  const busy = [...new Set(D.bookings.filter((b) => holdsDate(b) && tenantKey(b) === key).map((b) => b.date))].sort();
  // Pool refresher bookings are open to everyone: they neither start nor count toward the 7-day pause or the same-day rule.
  const bs = D.bookings.filter((b) => holdsDate(b) && !POOL.includes(b.track) && tenantKey(b) === key);
  const last = bs.reduce((m, b) => Math.max(m, +b.at || 0), 0);
  const dates = {};
  bs.forEach((b) => { const g = grpOf(b.track); (dates[b.date] = dates[b.date] || []); if (!dates[b.date].includes(g)) dates[b.date].push(g); });
  const lockUntil = last && last + TENANT_LOCK_MS > now ? last + TENANT_LOCK_MS : 0;
  // nextDate: the first date the company can have its next training: 7 days after its latest training date,
  // and not before the 7-day pause that started when it last booked ends.
  const lastDate = bs.reduce((m, b) => (b.date > m ? b.date : m), '');
  let nextDate = lastDate ? addD(lastDate, 7) : '';
  if (lockUntil) { const d = istDay(lockUntil); if (d > nextDate) nextDate = d; }
  return { company: tenantName(who), last, lockUntil, nextDate, dates, busy };
}

/* ---------------- training documents ----------------
   Trainers upload files (sent in chunks, joined in Firebase Storage) or add links.
   Each is tagged for Admin Training, User Training or both; clients see them on their dashboard. */
const DOC_TAGS = ['admin', 'user', 'both'];
const DOC_CHUNK = 2.5 * 1024 * 1024; // bytes per upload request (Vercel caps request bodies at 4.5 MB)
const DOC_MAX = 20 * 1024 * 1024;
const DOC_MAX_PARTS = Math.ceil(DOC_MAX / DOC_CHUNK);
const DOC_TYPES = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', csv: 'text/csv', txt: 'text/plain', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', mp4: 'video/mp4', zip: 'application/zip' };
function docOut(d) { return { id: d.id, kind: d.kind, title: d.title, track: d.track, url: d.kind === 'link' ? d.url : '', name: d.name || '', size: +d.size || 0, at: +d.at || 0 }; }
function safeName(n) { return String(n || '').replace(/[^A-Za-z0-9._ -]+/g, '_').replace(/^[ ._]+/, '').slice(-100) || 'file'; }

/** part: for an Admin Training slot, the part its bookings are for ('' while it has none). */
/* ---------------- Insta Help ----------------
   Troubleshooting steps and fixes for regular issues, shown in the client's "Insta Help" tab.
   Trainers add, edit and remove articles from the admin dashboard; until they change anything, these starters show. */
const HELP_CATS = ['Booking', 'Joining a session', 'Certificates', 'Leadrat CRM', 'Other'];
const DEFAULT_HELP = [
  { id: 'h-link', cat: 'Joining a session', title: "I didn't get the joining link", steps: ['Check the email address shown on your booking ticket (My bookings → View ticket).', 'Look in your Spam, Promotions or Updates folders for mail from Leadrat.', 'Add the session to your calendar with "Download calendar (.ics)" on the ticket so you have the date and time.', 'Still nothing 30 minutes before the session? Contact your Leadrat trainer with your Booking ID.'] },
  { id: 'h-dates', cat: 'Booking', title: "I can't pick the date I want", steps: ['Only dates with open seats are shown.', 'Your company can have one training per day, so dates with an existing booking are hidden.', 'After a booking, the next training can be from 7 days after it; the note above the calendar shows the first date.', 'Part 2 opens 7 days after Part 1, and Part 3 after Part 2.', 'Need a date that is not shown? Ask your trainer, who can reschedule a booking.'] },
  { id: 'h-move', cat: 'Booking', title: 'I need to change or cancel my booking', steps: ['Open My bookings → View ticket and note your Booking ID.', 'Contact your Leadrat trainer with the Booking ID and the new date you would like.', 'Your trainer can move the booking to another session; the change shows on your dashboard straight away.'] },
  { id: 'h-missed', cat: 'Joining a session', title: 'I missed my session', steps: ['A missed session can be booked again after 7 days.', 'Open Book training: the calendar shows the first date you can pick.', 'Pool refresher sessions (Wednesday and Thursday) are open to everyone if you need a quick recap.'] },
  { id: 'h-cert', cat: 'Certificates', title: "My certificate isn't showing", steps: ['Certification unlocks once your trainer marks your live session as attended.', 'Complete the Leadrat Academy Certification Program from the Certificates tab.', 'Your certificate appears in the Certificates tab once it is recorded. Allow a little time, then reload the page.'] },
  { id: 'h-page', cat: 'Other', title: "The page isn't loading or looks out of date", steps: ['Check the Live indicator at the top right; it should be green.', 'Reload the page (Ctrl + F5 on Windows, Cmd + Shift + R on Mac).', 'Try another browser, or switch off ad blockers for this site.', 'Still stuck? Contact your Leadrat trainer.'] },
];
const helpOf = (D) => (Array.isArray(D.settings.help) ? D.settings.help : DEFAULT_HELP);
function cleanHelp(p) {
  const title = String(p.title || '').trim().slice(0, 120);
  const steps = String(Array.isArray(p.steps) ? p.steps.join('\n') : p.steps || '').split('\n').map((x) => x.trim().slice(0, 400)).filter(Boolean).slice(0, 20);
  return { title, steps, cat: HELP_CATS.includes(p.cat) ? p.cat : 'Other' };
}

function sessOut(s, part) { return { id: s.id, track: s.track, part: part || '', lang: s.lang || '', date: s.date, time: s.time, dur: +s.dur || 60, cap: +s.cap || 0, trainer: s.trainer, status: s.status || 'open' }; }
function slotPart(D, sid) { const b = D.bookings.find((x) => x.sid === sid && x.status !== 'cancelled' && PARTS.includes(x.track)); return b ? b.track : ''; }
/** Can a booking for track go in session s? */
function fits(D, s, track) {
  if (s.track === track) return '';
  if (s.track === 'admin' && PARTS.includes(track)) {
    const part = slotPart(D, s.id);
    return !part || part === track ? '' : 'This slot is already teaching ' + PART_NAME[part] + '. Please pick another time.';
  }
  return 'Pick a session of the same training.';
}
/** A Microsoft Teams meeting link (https://teams.microsoft.com/… or https://teams.live.com/…), else ''. */
function teamsLink(v) {
  v = String(v || '').trim();
  if (!v || v.length > 1500) return '';
  try {
    const u = new URL(v);
    const h = u.hostname.toLowerCase();
    const ok = u.protocol === 'https:' && (h === 'teams.microsoft.com' || h.endsWith('.teams.microsoft.com') || h === 'teams.live.com' || h === 'teams.cloud.microsoft' || h.endsWith('.teams.cloud.microsoft'));
    return ok ? u.href : '';
  } catch (e) { return ''; }
}
/* Why a booking was rescheduled (recorded on every trainer reschedule, for the Reschedules report). */
const MOVE_REASONS = { trainer: 'By trainer', client: 'By client', technical: 'Technical issues', other: 'Other' };
function movesOf(b) { return Array.isArray(b.moves) ? b.moves : []; }
function itemOut(b) { return { bid: b.bid, sid: b.sid, track: b.track, date: b.date, time: b.time, dur: +b.dur || 60, trainer: b.trainer, link: b.link || '', seats: seatsOf(b), company: b.company, subdomain: b.subdomain || '', mobile: b.mobile || '', contact: b.contact, email: b.email, lang: b.lang, trainees: b.trainees, focus: b.focus, status: b.status, people: +b.people || 0, pref: b.pref || '', reply: b.reply || '', at: +b.at || 0 }; }
function certOut(c) { return { cid: c.cid, name: c.name, company: c.company, program: c.program, issued: c.issued, status: c.status || 'issued', at: +c.at || 0 }; }

/* ---------------- weekly timetable ----------------
   Monday to Friday: 4 training slots, at 11:00 AM and 4:30 PM one Admin Training slot (the part is set by
   its first booking) and one User Training slot.
   Pool refresher trainings, open to every client without any booking rule, in a fixed language:
     Wed 11:00 AM User Refresher (English)    Wed 4:30 PM Admin Refresher (Hindi)
     Thu 11:00 AM User Refresher (Hindi)      Thu 4:30 PM Admin Refresher (English)
   The timetable is kept SCHED_DAYS ahead; days already added are never re-added, so a session the
   trainer deletes stays deleted. */
const SCHED_VER = 2;
const SCHED_DAYS = 45;
const POOL_PLAN = { 3: [['ru', '11:00', 'English'], ['ra', '16:30', 'Hindi']], 4: [['ru', '11:00', 'Hindi'], ['ra', '16:30', 'English']] };
/* Sessions of the first starter timetable, replaced by this one when nobody has booked them. */
const OLD_SEED = ['p1@11:00', 'user@12:30', 'p2@15:00', 'p3@15:00', 'user@17:00'];
const CAP = { admin: 10, user: 20, ra: 20, ru: 20 };

function planDay(d) {
  const w = new Date(d + 'T00:00:00Z').getUTCDay(); // 0 Sun … 6 Sat
  if (w === 0 || w === 6) return [];
  const out = [];
  const add = (track, time, lang) => out.push({ id: d + '-' + track + '-' + time.replace(':', ''), track, date: d, time, dur: DUR[track], cap: CAP[track], trainer: '', lang: lang || '', status: 'open', seed: 1, created: Date.now() });
  for (const time of ['11:00', '16:30']) { add('admin', time); add('user', time); }
  (POOL_PLAN[w] || []).forEach(([track, time, lang]) => add(track, time, lang));
  return out;
}
function needsSchedule(D) { return D.settings.schedVer !== SCHED_VER || !(D.settings.seededTo >= addD(today(), SCHED_DAYS)); }
function ensureSchedule(D) {
  const td = today();
  if (D.settings.schedVer !== SCHED_VER) {
    const used = new Set(D.bookings.filter((b) => b.status !== 'cancelled').map((b) => b.sid));
    D.sessions = D.sessions.filter((s) => !(s.date >= td && !used.has(s.id) && OLD_SEED.includes(s.track + '@' + s.time)));
    D.settings.schedVer = SCHED_VER;
    D.settings.seededTo = '';
  }
  const until = addD(td, SCHED_DAYS);
  const have = new Set(D.sessions.map((s) => s.id));
  for (let d = D.settings.seededTo >= td ? addD(D.settings.seededTo, 1) : td; d <= until; d = addD(d, 1)) {
    planDay(d).forEach((s) => { if (!have.has(s.id)) D.sessions.push(s); });
  }
  D.settings.seededTo = until;
}

/** admin: also include each booking's reschedule history (reasons and notes are internal). */
function account(D, token, admin) {
  const its = D.bookings.filter((b) => b.token === token);
  const items = {}; its.forEach((b) => { items[b.bid] = itemOut(b); if (admin) items[b.bid].moves = movesOf(b); });
  const certs = {}; D.certificates.filter((c) => c.token === token).forEach((c) => { certs[c.cid] = certOut(c); });
  const last = its.slice().sort((a, b) => (+a.at) - (+b.at)).pop();
  return { profile: last ? { company: last.company, subdomain: last.subdomain || '', mobile: last.mobile || '', contact: last.contact, email: last.email, lang: last.lang } : null, items, certs };
}

/** Booking rules: one active booking per part, Part 2 ≥ 7 days after Part 1, Part 3 after Part 2, 7-day lock after a no-show. */
function elig(D, token, track) {
  const its = D.bookings.filter((b) => b.token === token);
  const st = (t) => {
    const m = its.filter((b) => b.track === t);
    const by = (k, desc) => m.filter((b) => b.status === k).sort((a, b) => (desc ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)))[0];
    return { conf: by('confirmed', false), att: by('attended', true), miss: by('noshow', true) };
  };
  const me = st(track); let min = today();
  if (me.conf) { const m = addD(me.conf.date, 7); if (m > min) min = m; }
  if (me.att && track !== 'user') return { ok: false, msg: 'You have already completed this training.' };
  if (me.miss && !me.att) { const u = addD(me.miss.date, 7); if (u > min) min = u; }
  const anchor = (t) => { const x = st(t); return (x.conf || x.att || {}).date; };
  if (track === 'p2') { const a = anchor('p1'); if (!a) return { ok: false, msg: 'Please book Admin Training Part 1 first.' }; const m = addD(a, 7); if (m > min) min = m; }
  if (track === 'p3') { const a = anchor('p2'); if (!a) return { ok: false, msg: 'Please book Admin Training Part 2 first.' }; const m = addD(a, 1); if (m > min) min = m; }
  return { ok: true, min };
}

export function createCore(store) {
  if (!store) throw new Error('Storage not connected');

  /** Everything the page needs. Clients get only their own account; a signed-in trainer gets all accounts. */
  /** sub: the subdomain the client entered before booking, so the page can show its tenant's 7-day pause and dates. */
  async function api_state(token, session, sub) {
    let D = await store.read();
    if (needsSchedule(D)) {
      await store.transact(async (T) => { if (needsSchedule(T)) ensureSchedule(T); });
      D = await store.read();
    }
    const me = principal(D, session);
    const admin = can(me, 'view_dashboard');
    const seats = [];
    D.bookings.forEach((b) => {
      if (b.status === 'cancelled') return;
      seatsOf(b).forEach((n) => seats.push({ sid: b.sid, n, bid: admin ? b.bid : 'booked' }));
    });
    const docs = (D.documents || []).map(docOut).sort((a, b) => b.at - a.at);
    const withTenant = (a, who) => Object.assign(a, { tenant: who ? tenantInfo(D, who) : null });
    const cs = cleanSub(sub);
    const mine = validTok(token) ? account(D, token) : null;
    if (mine) withTenant(mine, cs ? { subdomain: cs } : mine.profile);
    const out = { sessions: D.sessions.map((s) => { const o = sessOut(s, s.track === 'admin' ? slotPart(D, s.id) : ''); if (admin && s.link) o.link = s.link; return o; }), seats, config: { academyUrl: D.settings.academyUrl || '', help: helpOf(D) }, docs, mine, admin };
    if (me) out.me = me;
    if (admin) {
      const toks = {};
      D.bookings.forEach((b) => { if (b.token) toks[b.token] = 1; });
      D.certificates.forEach((c) => { if (c.token) toks[c.token] = 1; });
      out.accounts = Object.keys(toks).map((t) => { const a = Object.assign({ uid: t }, account(D, t, true)); return withTenant(a, a.profile); });
      // Names for the "Assign trainer" picker: active team members.
      out.trainers = (D.staff || []).filter((x) => x.status !== 'disabled').map((x) => (x.first + ' ' + x.last).trim()).sort((a, b) => a.localeCompare(b));
      if (can(me, 'manage_users')) {
        out.staff = (D.staff || []).map(staffOut).sort((a, b) => +b.at - +a.at);
        out.roles = rolesOf(D);
        out.perms = PERMS;
      }
    }
    return out;
  }

  /** Trainer sign-in. ip is set by api/rpc.js from the request, never by the browser. */
  async function api_login(pw, ip) {
    if (!process.env.ADMIN_PASSWORD) throw new Error('Trainer password is not set up. Add ADMIN_PASSWORD in the Vercel project settings.');
    const key = ipKey(ip), now = Date.now();
    const att = store.attempts || null;
    let rec = att ? (await att.get(key)) || null : null;
    if (rec && +rec.lockedUntil > now) return { ok: false, locked: true, msg: lockMsg(+rec.lockedUntil), retryAt: +rec.lockedUntil };
    if (checkPassword(pw)) {
      if (att && rec) await att.del(key);
      return Object.assign({ ok: true }, issueSession({ r: 'admin' }));
    }
    await new Promise((r) => setTimeout(r, LOGIN_DELAY_MS));
    rec = await noteFail(att, key, LOGIN_MAX_FAILS, LOGIN_WINDOW_MS, LOGIN_LOCK_MS);
    if (rec.lockedUntil) return { ok: false, locked: true, msg: lockMsg(rec.lockedUntil), retryAt: rec.lockedUntil };
    const left = LOGIN_MAX_FAILS - rec.fails;
    return { ok: false, msg: 'Wrong password. ' + left + ' attempt' + (left === 1 ? '' : 's') + ' left before a 15-minute lock.' };
  }

  /** Is this trainer session token still valid? */
  async function api_session(session) {
    if (!readToken(session)) return { ok: false };
    const me = principal(await store.read(), session);
    return me ? { ok: true, me } : { ok: false };
  }

  /** Leadrat team sign-up. The account waits for approval. ip is set by api/rpc.js. */
  async function api_staff_signup(form, ip) {
    form = form || {};
    const att = store.attempts || null, key = 'su' + ipKey(ip);
    const until = await lockedUntil(att, key);
    if (until) return { ok: false, msg: 'Too many sign-ups from this network. ' + lockMsg(until) };
    const errs = {};
    const first = String(form.first || '').trim().replace(/\s+/g, ' '), last = String(form.last || '').trim().replace(/\s+/g, ' ');
    if (!NAME_RE.test(first)) errs.first = first ? 'Use letters only (spaces, hyphens and apostrophes are fine).' : 'Enter your first name.';
    if (!NAME_RE.test(last)) errs.last = last ? 'Use letters only (spaces, hyphens and apostrophes are fine).' : 'Enter your last name.';
    const email = staffEmail(form.email);
    if (!email) errs.email = 'Use your @' + STAFF_DOMAIN + ' work email.';
    const mobile = cleanMobile(form.mobile);
    if (!mobile) errs.mobile = 'Enter a valid mobile number for the selected country.';
    const pp = pwProblem(form.password);
    if (pp) errs.password = pp;
    if (Object.keys(errs).length) return { ok: false, errs };
    const country = (parsePhoneNumberFromString(mobile) || {}).country || '';
    const r = await store.transact(async (D) => {
      D.staff = D.staff || [];
      const dup = D.staff.find((x) => x.email === email);
      if (dup) return { ok: false, errs: { email: 'An account with this email already exists. Sign in instead.' } };
      if (D.staff.some((x) => x.mobile === mobile)) return { ok: false, errs: { mobile: 'This mobile number is already used by another team account.' } };
      if (D.staff.filter((x) => !x.role).length >= 200) return { ok: false, msg: 'Too many accounts are waiting for a role. Please ask a Leadrat admin.' };
      D.staff.push({ id: rid('ST', 12), first, last, email, mobile, country, pw: hashPw(form.password), pwv: 0, status: 'active', role: DEFAULT_ROLE, at: String(Date.now()) });
      return { ok: true, id: D.staff[D.staff.length - 1].id };
    });
    if (r.ok) await noteFail(att, key, 5, 3600 * 1000, 3600 * 1000); // at most 5 sign-ups an hour per network
    // Signed in straight away.
    return r.ok ? Object.assign({ ok: true, email }, issueSession({ r: 'staff', uid: r.id, v: 0 })) : r;
  }

  /** Leadrat team sign-in (email + password). Shares the IP lockout with the master-password sign-in. */
  async function api_staff_login(email, pw, ip) {
    if (!sessionKey()) throw new Error('Sign-in is not set up. Add ADMIN_PASSWORD in the Vercel project settings.');
    const att = store.attempts || null, key = ipKey(ip);
    const until = await lockedUntil(att, key);
    if (until) return { ok: false, locked: true, msg: lockMsg(until), retryAt: until };
    const em = staffEmail(email);
    const D = await store.read();
    const s = em ? (D.staff || []).find((x) => x.email === em) : null;
    const good = checkPw(pw, s ? s.pw : '');
    if (!s || !good) {
      await new Promise((r) => setTimeout(r, LOGIN_DELAY_MS));
      const rec = await noteFail(att, key, LOGIN_MAX_FAILS, LOGIN_WINDOW_MS, LOGIN_LOCK_MS);
      if (rec.lockedUntil) return { ok: false, locked: true, msg: lockMsg(rec.lockedUntil), retryAt: rec.lockedUntil };
      const left = LOGIN_MAX_FAILS - rec.fails;
      return { ok: false, msg: 'Wrong email or password. ' + left + ' attempt' + (left === 1 ? '' : 's') + ' left before a 15-minute lock.' };
    }
    if (att) await att.del(key);
    if (s.status === 'disabled') return { ok: false, msg: 'Your account is disabled. Please contact a Leadrat admin.' };
    await store.transact(async (T) => { const x = (T.staff || []).find((y) => y.id === s.id); if (x) x.lastLogin = String(Date.now()); });
    return Object.assign({ ok: true }, issueSession({ r: 'staff', uid: s.id, v: +s.pwv || 0 }));
  }

  /** Books seats atomically: seats are re-checked inside the lock. */
  async function api_book(token, p) {
    if (!validTok(token)) return { ok: false, msg: 'Your browser session is invalid. Please reload the page.' };
    p = p || {};
    const f = p.form || {};
    const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
    const form = { company: str(f.company, 120), subdomain: cleanSub(f.subdomain), mobile: cleanMobile(f.mobile), contact: str(f.contact, 80), email: str(f.email, 120), lang: str(f.lang, 40), trainees: str(f.trainees, 600), focus: str(f.focus, 600) };
    if (!form.subdomain) return { ok: false, msg: 'Please enter your Leadrat subdomain (the part before .leadrat.com).' };
    if (!form.mobile) return { ok: false, msg: 'Please enter a valid mobile number for the selected country.' };
    // Company and contact name are optional (the booking pop-up no longer asks for them); the company defaults to the subdomain.
    if (!form.company) form.company = form.subdomain + '.leadrat.com';
    const emailErr = await checkEmail(form.email);
    if (emailErr) return { ok: false, msg: emailErr };

    // Dedicated training: a request without a slot; a trainer reviews it and confirms the date and time.
    const ded = DEDICATED[p.track];
    if (ded) {
      const people = Math.floor(+p.people || 0);
      if (!form.lang) return { ok: false, msg: 'Please choose the language for your training.' };
      if (people < ded.min) return { ok: false, msg: 'Dedicated ' + GRP_NAME[ded.grp] + ' needs at least ' + ded.min + (ded.grp === 'admin' ? ' admins.' : ' users.') };
      if (people > 500) return { ok: false, msg: 'Please enter up to 500 attendees.' };
      return store.transact(async (D) => {
        if (D.bookings.some((b) => b.token === token && b.track === p.track && b.status === 'requested')) return { ok: false, msg: 'You already have a dedicated training request under review.' };
        let bid; do { bid = rid('LR-', 6); } while (D.bookings.some((b) => b.bid === bid));
        const row = Object.assign({ bid, token, sid: '', track: p.track, date: '', time: '', dur: ded.dur, trainer: '', seats: '', people: String(people), pref: str(p.pref, 300) }, form, { status: 'requested', at: String(Date.now()), marked: '' });
        D.bookings.push(row);
        return { ok: true, item: itemOut(row) };
      });
    }

    const nums = (Array.isArray(p.seats) ? p.seats : []).map(Number).filter((n, i, a) => Number.isInteger(n) && n > 0 && a.indexOf(n) === i).sort((a, b) => a - b);

    return store.transact(async (D) => {
      const s = D.sessions.find((x) => x.id === String(p.sid));
      if (!s || s.status === 'closed') return { ok: false, msg: 'This session is no longer open for booking.' };
      if (past(s.date, s.time)) return { ok: false, msg: 'This session has already started.' };
      // An Admin Training slot takes any part; the page says which one (p.track).
      const track = s.track === 'admin' ? String(p.track || '') : s.track;
      if (!TRACKS.includes(track)) return { ok: false, msg: 'Choose which Admin Training part to book.' };
      const misfit = fits(D, s, track);
      if (misfit) return { ok: false, code: 'part', msg: misfit };
      const pool = POOL.includes(track);
      // Pool refreshers are held in a fixed language.
      if (pool && s.lang) form.lang = s.lang;
      if (!form.lang) return { ok: false, msg: 'Please choose the language for your training.' };
      const max = MAXSEATS[track] || 5;
      if (!nums.length || nums.length > max) return { ok: false, msg: 'Choose between 1 and ' + max + ' seats.' };
      const cap = +s.cap || 0, taken = {};
      D.bookings.forEach((b) => { if (b.sid === s.id && b.status !== 'cancelled') seatsOf(b).forEach((n) => { taken[n] = 1; }); });
      for (const n of nums) if (n > cap || taken[n]) return { ok: false, code: 'taken', n };
      // One training per day for a company (or browser), pool refreshers included.
      const tiDay = tenantInfo(D, form);
      if ((tiDay && tiDay.busy.includes(s.date)) || D.bookings.some((b) => b.token === token && holdsDate(b) && b.date === s.date)) return { ok: false, code: 'tenant_date', msg: (tiDay ? tiDay.company : 'Your team') + ' already has a training on ' + fmtDay(s.date) + '. Only one training can be booked per day, so please pick another date.' };
      if (!pool) {
        const e = elig(D, token, track);
        if (!e.ok) return { ok: false, msg: e.msg };
        if (s.date < e.min) return { ok: false, msg: 'This training can only be booked from ' + e.min + '.' };
        const ti = tenantInfo(D, form);
        if (ti && ti.nextDate && s.date < ti.nextDate) return { ok: false, code: 'tenant_lock', msg: ti.company + ' already has a training booked. The next one can be from ' + fmtDay(ti.nextDate) + ' (7 days after the current booking). Please pick a later date.' };
        const other = grpOf(track) === 'admin' ? 'user' : 'admin';
        if (ti && (ti.dates[s.date] || []).includes(other)) return { ok: false, code: 'tenant_date', msg: ti.company + ' already has ' + GRP_NAME[other] + ' on ' + fmtDay(s.date) + '. Admin Training and User Training can\'t be on the same day, so please pick another date.' };
      }
      let bid; do { bid = rid('LR-', 6); } while (D.bookings.some((b) => b.bid === bid));
      const dur = s.track === 'admin' ? DUR[track] : s.dur;
      const row = Object.assign({ bid, token, sid: s.id, track, date: s.date, time: s.time, dur, trainer: s.trainer, link: s.link || '', seats: nums.join(',') }, form, { status: 'confirmed', at: String(Date.now()), marked: '' });
      D.bookings.push(row);
      return { ok: true, item: itemOut(row) };
    });
  }

  /** Trainer actions (signed-in trainer session required). */
  async function api_admin(session, action, p) {
    if (!readToken(session)) return { error: SESSION_EXPIRED, code: 'session' };
    const me = principal(await store.read(), session);
    if (!me) return { error: SESSION_EXPIRED, code: 'session' };
    const need = ACTION_PERM[action];
    if (need === undefined) return { error: 'Unknown action.' };
    if (need && !can(me, need)) return { error: 'Your role (' + me.role + ') does not allow this. Ask a Leadrat admin with "Manage users" to change your role.', code: 'perm' };
    p = p || {};
    if (action === 'docChunk' || action === 'docFinish' || action === 'docDelete') return docAction(action, p);
    return store.transact(async (D) => {
      const find = (list, k, v) => list.find((x) => String(x[k]) === String(v));
      switch (action) {
        case 'saveSession': {
          const d = p.data || {}, id = String(p.id || '');
          // date-track-HHMM, plus an optional suffix for an extra slot at the same time as another one.
          if (!/^\d{4}-\d{2}-\d{2}-[a-z0-9]+-\d{4}(-[a-z0-9]{2,8})?$/.test(id)) return { error: 'Invalid session.' };
          if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.date)) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(d.time))) return { error: 'Pick a valid date and start time.' };
          const rawLink = String(d.link || '').trim(), link = teamsLink(rawLink);
          if (rawLink && !link) return { error: 'Paste a Microsoft Teams meeting link (it starts with https://teams.microsoft.com/ or https://teams.live.com/).' };
          if (find(D.sessions, 'id', id)) return { error: 'Session already exists.' };
          const tr = SESSION_TRACKS.includes(d.track) ? d.track : 'p1';
          const lang = POOL.includes(tr) && LANGS.includes(d.lang) ? d.lang : '';
          D.sessions.push({ id, track: tr, date: String(d.date), time: String(d.time), dur: tr === 'user' || tr === 'admin' ? DUR[tr] : (+d.dur || DUR[tr] || 60), cap: Math.max(1, Math.min(60, +d.cap || 1)), trainer: String(d.trainer || '').slice(0, 60), link, lang, status: 'open', extra: 1, created: Date.now() });
          break;
        }
        case 'updateSession': {
          const s = find(D.sessions, 'id', p.id); if (!s) return { error: 'Session not found.' };
          const d = p.data || {};
          if ('status' in d) s.status = d.status === 'closed' ? 'closed' : 'open';
          if ('cap' in d) s.cap = Math.max(1, Math.min(60, +d.cap || 1));
          break;
        }
        case 'deleteSession': {
          const s = find(D.sessions, 'id', p.id); if (!s) break;
          if (D.bookings.some((b) => b.sid === s.id && b.status !== 'cancelled')) return { error: 'This session has bookings.' };
          D.sessions = D.sessions.filter((x) => x !== s);
          break;
        }
        case 'helpSave': {
          const h = cleanHelp(p);
          if (!h.title) return { error: 'Enter a title.' };
          if (!h.steps.length) return { error: 'Add at least one step.' };
          const list = helpOf(D).map((x) => Object.assign({}, x));
          const cur = p.id ? list.find((x) => x.id === String(p.id)) : null;
          if (cur) Object.assign(cur, h, { at: Date.now() }); else list.unshift(Object.assign({ id: rid('H', 10) }, h, { at: Date.now() }));
          D.settings.help = list.slice(0, 100);
          break;
        }
        case 'helpDelete': {
          D.settings.help = helpOf(D).filter((x) => x.id !== String(p.id));
          break;
        }
        case 'setConfig': {
          const url = String(p.academyUrl || '');
          if (!/^https:\/\//.test(url)) return { error: 'Use a full https:// link.' };
          D.settings.academyUrl = url;
          break;
        }
        case 'updateBooking': {
          const b = find(D.bookings, 'bid', p.bid); if (!b) return { error: 'Booking not found.' };
          const q = p.patch || {};
          if (['confirmed', 'attended', 'noshow', 'cancelled'].includes(q.status)) b.status = q.status;
          if (Array.isArray(q.seats)) b.seats = q.seats.map(Number).filter((n) => n > 0).join(',');
          if (q.marked) b.marked = String(q.marked);
          break;
        }
        case 'slotInfo': {
          // Trainer and Teams meeting link for a booking's slot: saved on the session, so every company
          // booked into that slot (and later bookings) gets the same trainer and link. A dedicated
          // training has no shared slot, so it is saved on that booking only.
          const b = p.sid ? null : find(D.bookings, 'bid', p.bid);
          if (!p.sid && !b) return { error: 'Booking not found.' };
          if (p.sid && !find(D.sessions, 'id', p.sid)) return { error: 'Session not found.' };
          const trainer = String(p.trainer || '').trim().replace(/\s+/g, ' ').slice(0, 60);
          const raw = String(p.link || '').trim();
          const link = teamsLink(raw);
          if (raw && !link) return { error: 'Paste a Microsoft Teams meeting link (it starts with https://teams.microsoft.com/ or https://teams.live.com/).' };
          const s = p.sid ? find(D.sessions, 'id', p.sid) : b.sid ? find(D.sessions, 'id', b.sid) : null;
          if (s) {
            Object.assign(s, { trainer, link });
            D.bookings.forEach((x) => { if (x.sid === s.id && x.status !== 'cancelled') Object.assign(x, { trainer, link }); });
          } else Object.assign(b, { trainer, link });
          return { ok: true, shared: s ? D.bookings.filter((x) => x.sid === s.id && x.status !== 'cancelled').length : 1 };
        }
        case 'reschedule': {
          // Trainer override: moves a booking to another session of the same training, ignoring the client booking rules.
          const b = find(D.bookings, 'bid', p.bid); if (!b) return { error: 'Booking not found.' };
          if (b.status !== 'confirmed') return { error: 'Only scheduled bookings can be moved.' };
          const s = find(D.sessions, 'id', p.sid); if (!s) return { error: 'Session not found.' };
          if (s.id === b.sid) return { error: 'The booking is already in that session.' };
          const reason = MOVE_REASONS[p.reason] ? p.reason : '';
          if (!reason) return { error: 'Pick a reason for the reschedule.' };
          const note = String(p.note || '').trim().replace(/\s+/g, ' ').slice(0, 300);
          if (reason === 'other' && !note) return { error: 'Please specify the reason.' };
          const misfit = fits(D, s, b.track);
          if (misfit) return { error: misfit };
          const need = seatsOf(b).length || 1, used = {};
          D.bookings.forEach((x) => { if (x.sid === s.id && x.status !== 'cancelled') seatsOf(x).forEach((n) => { used[n] = 1; }); });
          const free = [];
          for (let n = 1; n <= (+s.cap || 0) && free.length < need; n++) if (!used[n]) free.push(n);
          if (free.length < need) return { error: 'That session has only ' + free.length + ' free seat' + (free.length === 1 ? '' : 's') + '; this booking needs ' + need + '.' };
          const move = { at: Date.now(), fromDate: b.date, fromTime: b.time, toDate: s.date, toTime: s.time, reason, note, by: me.name };
          Object.assign(b, { sid: s.id, date: s.date, time: s.time, dur: s.track === 'admin' ? DUR[b.track] : s.dur, trainer: s.trainer, link: s.link || '', seats: free.join(','), moved: String(Date.now()), moves: [...movesOf(b), move].slice(-50) });
          return { ok: true, item: Object.assign(itemOut(b), { moves: movesOf(b) }) };
        }
        case 'confirmRequest': {
          // Trainer confirms a dedicated training request with its date and time.
          const b = find(D.bookings, 'bid', p.bid); if (!b || !DEDICATED[b.track]) return { error: 'Request not found.' };
          if (b.status !== 'requested') return { error: 'This request was already handled.' };
          const date = String(p.date || ''), time = String(p.time || '');
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return { error: 'Enter the date and start time.' };
          if (past(date, time)) return { error: 'Pick a date and time in the future.' };
          Object.assign(b, { date, time, dur: Math.max(15, Math.min(480, +p.dur || DEDICATED[b.track].dur)), trainer: String(p.trainer || '').slice(0, 60), status: 'confirmed', reply: String(p.note || '').slice(0, 300), handled: String(Date.now()) });
          return { ok: true, item: itemOut(b) };
        }
        case 'declineRequest': {
          const b = find(D.bookings, 'bid', p.bid); if (!b || !DEDICATED[b.track]) return { error: 'Request not found.' };
          if (b.status !== 'requested') return { error: 'This request was already handled.' };
          Object.assign(b, { status: 'declined', reply: String(p.note || '').slice(0, 300), handled: String(Date.now()) });
          return { ok: true, item: itemOut(b) };
        }
        case 'docLink': {
          const title = String(p.title || '').trim().slice(0, 120), url = String(p.url || '').trim().slice(0, 1000);
          if (!title) return { error: 'Enter a title.' };
          if (!/^https:\/\/\S+$/.test(url)) return { error: 'Use a full https:// link.' };
          D.documents = D.documents || [];
          D.documents.push({ id: rid('DOC', 13), kind: 'link', title, track: DOC_TAGS.includes(p.track) ? p.track : 'both', url, at: String(Date.now()) });
          break;
        }
        case 'releaseSeat': {
          const n = +p.n;
          const b = D.bookings.find((x) => x.sid === String(p.sid) && x.status !== 'cancelled' && seatsOf(x).includes(n));
          if (!b) break;
          const ns = seatsOf(b).filter((x) => x !== n);
          b.seats = ns.join(',');
          if (!ns.length) b.status = 'cancelled';
          break;
        }
        case 'upsertCert': {
          const c = p.cert || {}, tok = String(p.token || '');
          if (!validTok(tok)) return { error: 'Unknown client.' };
          const o = { cid: String(c.cid || rid('LRC-', 8)), token: tok, name: String(c.name || '').slice(0, 80), company: String(c.company || '').slice(0, 120), program: c.program === 'admin' ? 'admin' : 'user', issued: String(c.issued || today()), status: c.status === 'revoked' ? 'revoked' : 'issued', at: String(c.at || Date.now()) };
          const row = find(D.certificates, 'cid', o.cid);
          if (row) Object.assign(row, o); else D.certificates.push(o);
          break;
        }
        case 'staffApprove': case 'staffUpdate': case 'staffReject': case 'staffRemove': case 'staffReset': {
          D.staff = D.staff || [];
          const s = find(D.staff, 'id', p.id);
          if (!s) return { error: 'This team member was removed.' };
          if (me.uid && s.id === me.uid) return { error: "You can't change your own account here. Ask another admin." };
          const isSuper = me.roleId === SUPER_ROLE;
          if (s.role === SUPER_ROLE && !isSuper) return { error: "Only a Super Admin can change a Super Admin's account." };
          if (action === 'staffReject') { if (s.role) return { error: 'This account already has a role. Use Remove instead.' }; D.staff = D.staff.filter((x) => x !== s); break; }
          if (action === 'staffRemove') { D.staff = D.staff.filter((x) => x !== s); break; }
          if (action === 'staffReset') {
            const temp = tempPassword();
            s.pw = hashPw(temp); s.pwv = (+s.pwv || 0) + 1;
            return { ok: true, temp };
          }
          const roles = rolesOf(D);
          if (p.role !== undefined || action === 'staffApprove') {
            const role = roles.find((r) => r.id === String(p.role || ''));
            if (!role) return { error: 'Pick a role.' };
            if (role.id === SUPER_ROLE && !isSuper) return { error: 'Only a Super Admin can give the Super Admin role.' };
            s.role = role.id;
          }
          if (action === 'staffApprove') {
            // Assigning the first role ('staffApprove' is kept as the action name).
            if (s.status === 'pending') s.status = 'active';
            s.approvedAt = String(Date.now()); s.approvedBy = me.name;
          } else if (p.status !== undefined) {
            if (!['active', 'disabled'].includes(p.status)) return { error: 'Unknown status.' };
            s.status = p.status;
          }
          break;
        }
        case 'roleSave': {
          const roles = rolesOf(D).slice(1), id = String(p.id || '');
          if (id === SUPER_ROLE) return { error: 'Super Admin always has every permission.' };
          const name = String(p.name || '').trim().replace(/\s+/g, ' ').slice(0, 40);
          if (name.length < 2) return { error: 'Give the role a name.' };
          if (rolesOf(D).some((r) => r.id !== id && r.name.toLowerCase() === name.toLowerCase())) return { error: 'A role with this name already exists.' };
          // Every role can at least open the dashboard; otherwise its members couldn't sign in.
          const perms = PERM_KEYS.filter((k) => k === 'view_dashboard' || (Array.isArray(p.perms) && p.perms.includes(k)));
          if (perms.includes('manage_users') && me.roleId !== SUPER_ROLE) return { error: 'Only a Super Admin can give a role the "Manage users" permission.' };
          const row = roles.find((r) => r.id === id);
          if (id && !row) return { error: 'This role was removed.' };
          if (row && row.perms.includes('manage_users') && me.roleId !== SUPER_ROLE) return { error: 'Only a Super Admin can edit a role that has "Manage users".' };
          if (row) Object.assign(row, { name, perms }); else { if (roles.length >= 30) return { error: 'You can have at most 30 roles.' }; roles.push({ id: rid('r', 8).toLowerCase(), name, perms }); }
          D.settings.roles = roles;
          break;
        }
        case 'roleDelete': {
          const id = String(p.id || '');
          if (id === SUPER_ROLE) return { error: "Super Admin is built in and can't be deleted." };
          if (id === DEFAULT_ROLE) return { error: "Trainer is the default role for new sign-ups and can't be deleted." };
          const n = (D.staff || []).filter((x) => x.role === id).length;
          if (n) return { error: 'Move the ' + n + ' team member' + (n === 1 ? '' : 's') + ' with this role to another role first.' };
          const row = rolesOf(D).find((r) => r.id === id);
          if (row && row.perms.includes('manage_users') && me.roleId !== SUPER_ROLE) return { error: 'Only a Super Admin can delete a role that has "Manage users".' };
          D.settings.roles = rolesOf(D).slice(1).filter((r) => r.id !== id);
          break;
        }
        case 'myPassword': {
          if (!me.uid) return { error: 'The master password is set in the Vercel project settings (ADMIN_PASSWORD).' };
          const s = find(D.staff || [], 'id', me.uid);
          if (!s || !checkPw(p.old, s.pw)) return { error: 'Your current password is wrong.' };
          const pp = pwProblem(p.password);
          if (pp) return { error: pp };
          s.pw = hashPw(p.password); s.pwv = (+s.pwv || 0) + 1;
          // The old session ends; hand back a fresh one so this device stays signed in.
          return Object.assign({ ok: true }, issueSession({ r: 'staff', uid: s.id, v: s.pwv }));
        }
        default: return { error: 'Unknown action.' };
      }
      return { ok: true };
    });
  }

  /** Document uploads and deletes: these touch Firebase Storage, so they run outside the data transaction. */
  async function docAction(action, p) {
    const files = store.files;
    const fail = (e) => ({ error: 'File storage error: ' + String((e && e.message) || e) + '. Check that Firebase Storage is enabled for this project (see SETUP.md).' });
    if (action === 'docDelete') {
      const gone = await store.transact(async (D) => {
        const d = (D.documents || []).find((x) => x.id === String(p.id));
        if (d) D.documents = D.documents.filter((x) => x !== d);
        return d || null;
      });
      if (gone && gone.path && files) { try { await files.remove(gone.path); } catch (e) { /* file already gone */ } }
      return { ok: true };
    }
    if (!files) return { error: 'File storage is not set up on the server.' };
    const id = String(p.id || '');
    if (!/^[A-Za-z0-9]{16}$/.test(id)) return { error: 'Invalid upload.' };
    if (action === 'docChunk') {
      const n = +p.n, buf = Buffer.from(String(p.data || ''), 'base64');
      if (!Number.isInteger(n) || n < 0 || n >= DOC_MAX_PARTS || !buf.length || buf.length > DOC_CHUNK) return { error: 'Invalid upload chunk.' };
      try { await files.saveChunk(id, n, buf); } catch (e) { return fail(e); }
      return { ok: true };
    }
    // docFinish: join the chunks into one file, then list it for clients.
    const parts = +p.parts, name = safeName(p.name), ext = (name.split('.').pop() || '').toLowerCase();
    const title = String(p.title || '').trim().slice(0, 120) || name;
    if (!Number.isInteger(parts) || parts < 1 || parts > DOC_MAX_PARTS) return { error: 'Invalid upload.' };
    if (!DOC_TYPES[ext]) return { error: 'This file type is not allowed. Use PDF, Word, PowerPoint, Excel, CSV, text, image, MP4 or ZIP.' };
    let r;
    try { r = await files.finish(id, parts, { name, type: DOC_TYPES[ext] }); } catch (e) { return fail(e); }
    if (r.size > DOC_MAX) { try { await files.remove(r.path); } catch (e) { /* ignore */ } return { error: 'Files can be at most 20 MB.' }; }
    return store.transact(async (D) => {
      D.documents = D.documents || [];
      D.documents.push({ id: 'DOC' + id.slice(0, 13), kind: 'file', title, track: DOC_TAGS.includes(p.track) ? p.track : 'both', path: r.path, name, size: r.size, at: String(Date.now()) });
      return { ok: true };
    });
  }

  /** A short-lived download link for a training document (anyone on the client page may open documents). */
  async function api_doc(id) {
    const D = await store.read();
    const d = (D.documents || []).find((x) => x.id === String(id));
    if (!d) return { error: 'This document was removed.' };
    if (d.kind === 'link') return { url: d.url };
    if (!store.files) return { error: 'File storage is not set up on the server.' };
    return { url: await store.files.url(d.path) };
  }

  /** Checks an email address before the client continues (format, and that its domain can receive mail). */
  async function api_email(email) {
    const msg = await checkEmail(String(email || '').slice(0, 300));
    return msg ? { ok: false, msg } : { ok: true };
  }

  return { api_state, api_login, api_session, api_staff_signup, api_staff_login, api_book, api_admin, api_doc, api_email };
}
