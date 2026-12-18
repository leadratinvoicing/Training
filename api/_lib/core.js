/**
 * Leadrat Client Onboarding & Training: server logic.
 * createCore(store) works on a plain data object
 *   D = { sessions: [...], bookings: [...], certificates: [...], settings: { academyUrl, seeded } }
 * through a store with two methods:
 *   read()        → D (a fresh copy)
 *   transact(fn)  → runs fn(D) atomically and saves whatever fn changed in D
 * The Firestore store (firestore.js) runs every transact() as a Firestore transaction,
 * so seats are re-checked and written atomically and can never be double-booked.
 */

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const TZ = 'Asia/Kolkata';
const SESSION_HOURS = 12;
const LOGIN_DELAY_MS = 800; // slows down password guessing
const MAXSEATS = { p1: 5, p2: 5, p3: 5, user: 10 };
const TRACKS = ['p1', 'p2', 'p3', 'user'];

/* ---------------- small utils ---------------- */

function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function nowHM() {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const g = (t) => p.find((x) => x.type === t).value;
  return g('hour') + ':' + g('minute');
}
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
function sessionKey() { const pw = process.env.ADMIN_PASSWORD; return pw ? sha('lr-admin|' + (process.env.ADMIN_SESSION_SECRET || '') + '|' + pw) : null; }
function sign(body) { return createHmac('sha256', sessionKey()).update(body).digest('base64url'); }
function checkPassword(pw) { const real = process.env.ADMIN_PASSWORD; return !!pw && !!real && safeEq(pw, real); }
function issueSession() {
  const exp = Date.now() + SESSION_HOURS * 3600 * 1000;
  const body = Buffer.from(JSON.stringify({ r: 'admin', exp })).toString('base64url');
  return { token: body + '.' + sign(body), exp };
}
function isAdmin(tok) {
  if (!sessionKey() || typeof tok !== 'string' || tok.length > 400) return false;
  const i = tok.indexOf('.'); if (i < 1) return false;
  const body = tok.slice(0, i), sig = tok.slice(i + 1);
  if (!safeEq(sig, sign(body))) return false;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); return p.r === 'admin' && +p.exp > Date.now(); } catch (e) { return false; }
}
const SESSION_EXPIRED = 'Your trainer session has expired. Please sign in again.';

/* Brute-force protection: failed sign-ins are counted per client IP (stored hashed).
   LOGIN_MAX_FAILS failures within LOGIN_WINDOW_MS lock that IP out for LOGIN_LOCK_MS. */
const LOGIN_MAX_FAILS = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LOCK_MS = 15 * 60 * 1000;
function ipKey(ip) { return createHash('sha256').update('lr-ip|' + String(ip || 'unknown')).digest('hex').slice(0, 40); }
function lockMsg(until) { const m = Math.max(1, Math.ceil((until - Date.now()) / 60000)); return 'Too many attempts, try again in ' + m + ' minute' + (m === 1 ? '' : 's') + '.'; }
function seatsOf(b) { return String(b.seats || '').split(',').map(Number).filter((n) => n > 0); }

function sessOut(s) { return { id: s.id, track: s.track, date: s.date, time: s.time, dur: +s.dur || 60, cap: +s.cap || 0, trainer: s.trainer, status: s.status || 'open' }; }
function itemOut(b) { return { bid: b.bid, sid: b.sid, track: b.track, date: b.date, time: b.time, dur: +b.dur || 60, trainer: b.trainer, seats: seatsOf(b), company: b.company, contact: b.contact, email: b.email, lang: b.lang, trainees: b.trainees, focus: b.focus, status: b.status, at: +b.at || 0 }; }
function certOut(c) { return { cid: c.cid, name: c.name, company: c.company, program: c.program, issued: c.issued, status: c.status || 'issued', at: +c.at || 0 }; }

/** Starter schedule for the next 45 days (weekdays), added the first time there are no sessions. */
function seedSessions(D) {
  const start = today();
  for (let i = 1; i <= 45; i++) {
    const d = addD(start, i);
    const w = new Date(d + 'T00:00:00Z').getUTCDay(); // 0 Sun … 6 Sat
    if (w === 0 || w === 6) continue;
    const add = (track, time, dur, cap, trainer) => D.sessions.push({ id: d + '-' + track + '-' + time.replace(':', ''), track, date: d, time, dur, cap, trainer, status: 'open', created: Date.now() });
    add('p1', '11:00', 90, 10, 'Ananya R.');
    add('user', '12:30', 45, 20, 'Sana K.');
    if (w === 2 || w === 4) add('p2', '15:00', 90, 10, 'Rahul M.');
    if (w === 3 || w === 5) add('p3', '15:00', 120, 10, 'Rahul M.');
    if (w === 1 || w === 3 || w === 5) add('user', '17:00', 45, 20, 'Sana K.');
  }
}

function account(D, token) {
  const its = D.bookings.filter((b) => b.token === token);
  const items = {}; its.forEach((b) => { items[b.bid] = itemOut(b); });
  const certs = {}; D.certificates.filter((c) => c.token === token).forEach((c) => { certs[c.cid] = certOut(c); });
  const last = its.slice().sort((a, b) => (+a.at) - (+b.at)).pop();
  return { profile: last ? { company: last.company, contact: last.contact, email: last.email, lang: last.lang } : null, items, certs };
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
  if (me.conf) return { ok: false, msg: 'You already have this training scheduled.' };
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
  async function api_state(token, session) {
    let D = await store.read();
    if (!D.sessions.length && !D.settings.seeded) {
      await store.transact(async (T) => {
        if (!T.sessions.length && !T.settings.seeded) { seedSessions(T); T.settings.seeded = true; }
      });
      D = await store.read();
    }
    const admin = isAdmin(session);
    const seats = [];
    D.bookings.forEach((b) => {
      if (b.status === 'cancelled') return;
      seatsOf(b).forEach((n) => seats.push({ sid: b.sid, n, bid: admin ? b.bid : 'booked' }));
    });
    const out = { sessions: D.sessions.map(sessOut), seats, config: { academyUrl: D.settings.academyUrl || '' }, mine: validTok(token) ? account(D, token) : null, admin };
    if (admin) {
      const toks = {};
      D.bookings.forEach((b) => { if (b.token) toks[b.token] = 1; });
      D.certificates.forEach((c) => { if (c.token) toks[c.token] = 1; });
      out.accounts = Object.keys(toks).map((t) => Object.assign({ uid: t }, account(D, t)));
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
      return Object.assign({ ok: true }, issueSession());
    }
    await new Promise((r) => setTimeout(r, LOGIN_DELAY_MS));
    if (!rec || now - (+rec.first || 0) > LOGIN_WINDOW_MS || +rec.lockedUntil) rec = { fails: 0, first: now, lockedUntil: 0 };
    rec.fails += 1;
    if (rec.fails >= LOGIN_MAX_FAILS) rec.lockedUntil = now + LOGIN_LOCK_MS;
    if (att) await att.set(key, rec);
    if (rec.lockedUntil) return { ok: false, locked: true, msg: lockMsg(rec.lockedUntil), retryAt: rec.lockedUntil };
    const left = LOGIN_MAX_FAILS - rec.fails;
    return { ok: false, msg: 'Wrong password. ' + left + ' attempt' + (left === 1 ? '' : 's') + ' left before a 15-minute lock.' };
  }

  /** Is this trainer session token still valid? */
  async function api_session(session) {
    return { ok: isAdmin(session) };
  }

  /** Books seats atomically: seats are re-checked inside the lock. */
  async function api_book(token, p) {
    if (!validTok(token)) return { ok: false, msg: 'Your browser session is invalid. Please reload the page.' };
    p = p || {};
    const f = p.form || {};
    const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
    const form = { company: str(f.company, 120), contact: str(f.contact, 80), email: str(f.email, 120), lang: str(f.lang, 40), trainees: str(f.trainees, 600), focus: str(f.focus, 600) };
    if (!form.company || !form.contact || !form.lang || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return { ok: false, msg: 'Please fill in all required details.' };
    const nums = (Array.isArray(p.seats) ? p.seats : []).map(Number).filter((n, i, a) => Number.isInteger(n) && n > 0 && a.indexOf(n) === i).sort((a, b) => a - b);

    return store.transact(async (D) => {
      const s = D.sessions.find((x) => x.id === String(p.sid));
      if (!s || s.status === 'closed') return { ok: false, msg: 'This session is no longer open for booking.' };
      if (past(s.date, s.time)) return { ok: false, msg: 'This session has already started.' };
      const max = MAXSEATS[s.track] || 5;
      if (!nums.length || nums.length > max) return { ok: false, msg: 'Choose between 1 and ' + max + ' seats.' };
      const cap = +s.cap || 0, taken = {};
      D.bookings.forEach((b) => { if (b.sid === s.id && b.status !== 'cancelled') seatsOf(b).forEach((n) => { taken[n] = 1; }); });
      for (const n of nums) if (n > cap || taken[n]) return { ok: false, code: 'taken', n };
      const e = elig(D, token, s.track);
      if (!e.ok) return { ok: false, msg: e.msg };
      if (s.date < e.min) return { ok: false, msg: 'This training can only be booked from ' + e.min + '.' };
      let bid; do { bid = rid('LR-', 6); } while (D.bookings.some((b) => b.bid === bid));
      const row = Object.assign({ bid, token, sid: s.id, track: s.track, date: s.date, time: s.time, dur: s.dur, trainer: s.trainer, seats: nums.join(',') }, form, { status: 'confirmed', at: String(Date.now()), marked: '' });
      D.bookings.push(row);
      return { ok: true, item: itemOut(row) };
    });
  }

  /** Trainer actions (signed-in trainer session required). */
  async function api_admin(session, action, p) {
    if (!isAdmin(session)) return { error: SESSION_EXPIRED, code: 'session' };
    p = p || {};
    return store.transact(async (D) => {
      const find = (list, k, v) => list.find((x) => String(x[k]) === String(v));
      switch (action) {
        case 'saveSession': {
          const d = p.data || {}, id = String(p.id || '');
          if (!/^\d{4}-\d{2}-\d{2}-[a-z0-9]+-\d{4}$/.test(id)) return { error: 'Invalid session.' };
          if (find(D.sessions, 'id', id)) return { error: 'Session already exists.' };
          const tr = TRACKS.includes(d.track) ? d.track : 'p1';
          D.sessions.push({ id, track: tr, date: String(d.date), time: String(d.time), dur: tr === 'user' ? 45 : (+d.dur || 60), cap: Math.max(1, Math.min(60, +d.cap || 1)), trainer: String(d.trainer || '').slice(0, 60), status: 'open', created: Date.now() });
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
        default: return { error: 'Unknown action.' };
      }
      return { ok: true };
    });
  }

  return { api_state, api_login, api_session, api_book, api_admin };
}
