/**
 * Leadrat Client Onboarding & Training — Google Apps Script backend.
 * Data lives in this Google Sheet (tabs: Sessions, Bookings, Certificates, Settings).
 * Only people you share the Sheet with can see the results. Clients only ever see
 * their own bookings and certificates through the web page.
 *
 * First time: run setup() once from the editor (see the setup guide).
 */

const TZ = 'Asia/Kolkata';
const DEFAULT_ADMIN_PASSWORD = 'change-this-password';   // setup() stores it; change it in Project Settings › Script properties
const SHEETS = {
  Sessions:     ['id', 'track', 'date', 'time', 'dur', 'cap', 'trainer', 'status', 'created'],
  Bookings:     ['bid', 'token', 'sid', 'track', 'date', 'time', 'dur', 'trainer', 'seats', 'company', 'contact', 'email', 'lang', 'trainees', 'focus', 'status', 'at', 'marked'],
  Certificates: ['cid', 'token', 'name', 'company', 'program', 'issued', 'status', 'at'],
  Settings:     ['key', 'value']
};
const MAXSEATS = { p1: 5, p2: 5, p3: 5, user: 10 };

/* ---------------- web app ---------------- */

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Leadrat Client Onboarding & Training')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ---------------- JSON API for the React front end (Vercel) ---------------- */
// POST body (Content-Type text/plain): {"fn": "api_state" | "api_login" | "api_book" | "api_admin", "args": [...]}
// Returns {"ok": true, "result": ...} or {"ok": false, "error": "..."}.
const API_FNS_ = { api_state: api_state, api_login: api_login, api_book: api_book, api_admin: api_admin };

function doPost(e) {
  let out;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = API_FNS_[req.fn];
    if (!fn) throw new Error('Unknown function');
    out = { ok: true, result: fn.apply(null, Array.isArray(req.args) ? req.args : []) };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}


/* ---------------- one-time setup ---------------- */

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Open this script from your Google Sheet (Extensions › Apps Script), then run setup again.');
  const P = PropertiesService.getScriptProperties();
  P.setProperty('SHEET_ID', ss.getId());
  if (!P.getProperty('ADMIN_PASSWORD')) P.setProperty('ADMIN_PASSWORD', DEFAULT_ADMIN_PASSWORD);
  Object.keys(SHEETS).forEach(function (name) {
    const head = SHEETS[name];
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    sh.getRange(1, 1, sh.getMaxRows(), head.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#0e3b34').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  });
  const blank = ss.getSheetByName('Sheet1');
  if (blank && blank.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(blank);
  if (ss.getSheetByName('Sessions').getLastRow() < 2) seedSessions_();
  invalidate_();
  return 'Setup complete. Admin password: ' + P.getProperty('ADMIN_PASSWORD');
}

/** Adds a starter schedule for the next 45 days (weekdays). Delete or edit rows freely. */
function seedSessions_() {
  const start = today_();
  for (let i = 1; i <= 45; i++) {
    const d = addD_(start, i);
    const w = new Date(d + 'T00:00:00Z').getUTCDay();          // 0 Sun … 6 Sat
    if (w === 0 || w === 6) continue;
    const add = function (track, time, dur, cap, trainer) {
      append_('Sessions', { id: d + '-' + track + '-' + time.replace(':', ''), track: track, date: d, time: time, dur: dur, cap: cap, trainer: trainer, status: 'open', created: Date.now() });
    };
    add('p1', '11:00', 90, 10, 'Ananya R.');
    add('user', '12:30', 45, 20, 'Sana K.');
    if (w === 2 || w === 4) add('p2', '15:00', 90, 10, 'Rahul M.');
    if (w === 3 || w === 5) add('p3', '15:00', 120, 10, 'Rahul M.');
    if (w === 1 || w === 3 || w === 5) add('user', '17:00', 45, 20, 'Sana K.');
  }
}

/* ---------------- storage helpers ---------------- */

function book_() {
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function load_(fresh) {
  const cache = CacheService.getScriptCache();
  if (!fresh) { const j = cache.get('all'); if (j) return JSON.parse(j); }
  const ss = book_(), D = {};
  Object.keys(SHEETS).forEach(function (name) {
    const head = SHEETS[name], sh = ss.getSheetByName(name);
    const v = sh ? sh.getDataRange().getDisplayValues() : [];
    D[name] = v.slice(1).map(function (r, i) {
      const o = { _row: i + 2 };
      head.forEach(function (h, j) { o[h] = r[j] === undefined ? '' : String(r[j]).trim(); });
      return o;
    }).filter(function (o) { return o[head[0]] !== ''; });
  });
  const j = JSON.stringify(D);
  if (j.length < 90000) cache.put('all', j, 10);
  return D;
}

function invalidate_() { CacheService.getScriptCache().remove('all'); }

function append_(name, obj) {
  const sh = book_().getSheetByName(name), head = SHEETS[name];
  const r = sh.getLastRow() + 1;
  if (r > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
  const rg = sh.getRange(r, 1, 1, head.length);
  rg.setNumberFormat('@');
  rg.setValues([head.map(function (h) { return obj[h] == null ? '' : String(obj[h]); })]);
}

function update_(name, row, patch) {
  const sh = book_().getSheetByName(name), head = SHEETS[name];
  const o = Object.assign({}, row, patch);
  const rg = sh.getRange(row._row, 1, 1, head.length);
  rg.setNumberFormat('@');
  rg.setValues([head.map(function (h) { return o[h] == null ? '' : String(o[h]); })]);
}

/* ---------------- small utils ---------------- */

function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function nowHM_() { return Utilities.formatDate(new Date(), TZ, 'HH:mm'); }
function addD_(s, n) { const p = s.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10); }
function past_(d, t) { const td = today_(); return d < td || (d === td && t <= nowHM_()); }
function rid_(prefix, n) { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)]; return prefix + s; }
function validTok_(t) { return typeof t === 'string' && /^[A-Za-z0-9]{24}$/.test(t); }
function isAdmin_(pw) { const real = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD'); return !!pw && !!real && String(pw) === real; }
function seatsOf_(b) { return String(b.seats || '').split(',').map(Number).filter(function (n) { return n > 0; }); }

function sessOut_(s) { return { id: s.id, track: s.track, date: s.date, time: s.time, dur: +s.dur || 60, cap: +s.cap || 0, trainer: s.trainer, status: s.status || 'open' }; }
function itemOut_(b) { return { bid: b.bid, sid: b.sid, track: b.track, date: b.date, time: b.time, dur: +b.dur || 60, trainer: b.trainer, seats: seatsOf_(b), company: b.company, contact: b.contact, email: b.email, lang: b.lang, trainees: b.trainees, focus: b.focus, status: b.status, at: +b.at || 0 }; }
function certOut_(c) { return { cid: c.cid, name: c.name, company: c.company, program: c.program, issued: c.issued, status: c.status || 'issued', at: +c.at || 0 }; }

function account_(D, token) {
  const its = D.Bookings.filter(function (b) { return b.token === token; });
  const items = {}; its.forEach(function (b) { items[b.bid] = itemOut_(b); });
  const certs = {}; D.Certificates.filter(function (c) { return c.token === token; }).forEach(function (c) { certs[c.cid] = certOut_(c); });
  const last = its.slice().sort(function (a, b) { return (+a.at) - (+b.at); }).pop();
  return { profile: last ? { company: last.company, contact: last.contact, email: last.email, lang: last.lang } : null, items: items, certs: certs };
}

/* ---------------- public API (called by the page) ---------------- */

/** Everything the page needs. Clients get only their own account; the trainer (with password) gets all accounts. */
function api_state(token, pw) {
  const D = load_(false), admin = isAdmin_(pw);
  const seats = [];
  D.Bookings.forEach(function (b) {
    if (b.status === 'cancelled') return;
    seatsOf_(b).forEach(function (n) { seats.push({ sid: b.sid, n: n, bid: admin ? b.bid : 'booked' }); });
  });
  const cfg = {}; D.Settings.forEach(function (r) { cfg[r.key] = r.value; });
  const out = { sessions: D.Sessions.map(sessOut_), seats: seats, config: { academyUrl: cfg.academyUrl || '' }, mine: validTok_(token) ? account_(D, token) : null, admin: admin };
  if (admin) {
    const toks = {};
    D.Bookings.forEach(function (b) { if (b.token) toks[b.token] = 1; });
    D.Certificates.forEach(function (c) { if (c.token) toks[c.token] = 1; });
    out.accounts = Object.keys(toks).map(function (t) { return Object.assign({ uid: t }, account_(D, t)); });
  }
  return out;
}

function api_login(pw) { return isAdmin_(pw); }

/** Books seats atomically: one booking at a time, seats re-checked inside the lock. */
function api_book(token, p) {
  if (!validTok_(token)) return { ok: false, msg: 'Your browser session is invalid. Please reload the page.' };
  p = p || {};
  const f = p.form || {};
  const str = function (v, n) { return String(v == null ? '' : v).trim().slice(0, n); };
  const form = { company: str(f.company, 120), contact: str(f.contact, 80), email: str(f.email, 120), lang: str(f.lang, 40), trainees: str(f.trainees, 600), focus: str(f.focus, 600) };
  if (!form.company || !form.contact || !form.lang || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return { ok: false, msg: 'Please fill in all required details.' };
  const nums = (p.seats || []).map(Number).filter(function (n, i, a) { return Number.isInteger(n) && n > 0 && a.indexOf(n) === i; }).sort(function (a, b) { return a - b; });

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, msg: 'Booking is busy right now. Please try again in a moment.' };
  try {
    const D = load_(true);
    const s = D.Sessions.filter(function (x) { return x.id === String(p.sid); })[0];
    if (!s || s.status === 'closed') return { ok: false, msg: 'This session is no longer open for booking.' };
    if (past_(s.date, s.time)) return { ok: false, msg: 'This session has already started.' };
    const max = MAXSEATS[s.track] || 5;
    if (!nums.length || nums.length > max) return { ok: false, msg: 'Choose between 1 and ' + max + ' seats.' };
    const cap = +s.cap || 0, taken = {};
    D.Bookings.forEach(function (b) { if (b.sid === s.id && b.status !== 'cancelled') seatsOf_(b).forEach(function (n) { taken[n] = 1; }); });
    for (let i = 0; i < nums.length; i++) if (nums[i] > cap || taken[nums[i]]) return { ok: false, code: 'taken', n: nums[i] };
    const e = elig_(D, token, s.track);
    if (!e.ok) return { ok: false, msg: e.msg };
    if (s.date < e.min) return { ok: false, msg: 'This training can only be booked from ' + e.min + '.' };
    let bid; do { bid = rid_('LR-', 6); } while (D.Bookings.some(function (b) { return b.bid === bid; }));
    const row = Object.assign({ bid: bid, token: token, sid: s.id, track: s.track, date: s.date, time: s.time, dur: s.dur, trainer: s.trainer, seats: nums.join(',') }, form, { status: 'confirmed', at: String(Date.now()), marked: '' });
    append_('Bookings', row);
    SpreadsheetApp.flush();
    invalidate_();
    return { ok: true, item: itemOut_(row) };
  } finally { lock.releaseLock(); }
}

/** Same booking rules the page shows: one active booking per part, Part 2 ≥ 7 days after Part 1, Part 3 after Part 2, 7-day lock after a no-show. */
function elig_(D, token, track) {
  const its = D.Bookings.filter(function (b) { return b.token === token; });
  const st = function (t) {
    const m = its.filter(function (b) { return b.track === t; });
    const by = function (k, desc) { return m.filter(function (b) { return b.status === k; }).sort(function (a, b) { return desc ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date); })[0]; };
    return { conf: by('confirmed', false), att: by('attended', true), miss: by('noshow', true) };
  };
  const me = st(track); let min = today_();
  if (me.conf) return { ok: false, msg: 'You already have this training scheduled.' };
  if (me.att && track !== 'user') return { ok: false, msg: 'You have already completed this training.' };
  if (me.miss && !me.att) { const u = addD_(me.miss.date, 7); if (u > min) min = u; }
  const anchor = function (t) { const x = st(t); return (x.conf || x.att || {}).date; };
  if (track === 'p2') { const a = anchor('p1'); if (!a) return { ok: false, msg: 'Please book Admin Training Part 1 first.' }; const m = addD_(a, 7); if (m > min) min = m; }
  if (track === 'p3') { const a = anchor('p2'); if (!a) return { ok: false, msg: 'Please book Admin Training Part 2 first.' }; const m = addD_(a, 1); if (m > min) min = m; }
  return { ok: true, min: min };
}

/* ---------------- trainer API (password required) ---------------- */

function api_admin(pw, action, p) {
  if (!isAdmin_(pw)) return { error: 'Not signed in as trainer.' };
  p = p || {};
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { error: 'Busy, please try again.' };
  try {
    const D = load_(true);
    const find = function (list, k, v) { return list.filter(function (x) { return x[k] === String(v); })[0]; };
    switch (action) {
      case 'saveSession': {
        const d = p.data || {}, id = String(p.id || '');
        if (!/^\d{4}-\d{2}-\d{2}-[a-z0-9]+-\d{4}$/.test(id)) return { error: 'Invalid session.' };
        if (find(D.Sessions, 'id', id)) return { error: 'Session already exists.' };
        const tr = ['p1', 'p2', 'p3', 'user'].indexOf(d.track) >= 0 ? d.track : 'p1';
        append_('Sessions', { id: id, track: tr, date: String(d.date), time: String(d.time), dur: tr === 'user' ? 45 : (+d.dur || 60), cap: Math.max(1, Math.min(60, +d.cap || 1)), trainer: String(d.trainer || '').slice(0, 60), status: 'open', created: Date.now() });
        break;
      }
      case 'updateSession': {
        const s = find(D.Sessions, 'id', p.id); if (!s) return { error: 'Session not found.' };
        const d = p.data || {}, patch = {};
        if ('status' in d) patch.status = d.status === 'closed' ? 'closed' : 'open';
        if ('cap' in d) patch.cap = Math.max(1, Math.min(60, +d.cap || 1));
        update_('Sessions', s, patch);
        break;
      }
      case 'deleteSession': {
        const s = find(D.Sessions, 'id', p.id); if (!s) break;
        if (D.Bookings.some(function (b) { return b.sid === s.id && b.status !== 'cancelled'; })) return { error: 'This session has bookings.' };
        book_().getSheetByName('Sessions').deleteRow(s._row);
        break;
      }
      case 'setConfig': {
        const url = String(p.academyUrl || '');
        if (!/^https:\/\//.test(url)) return { error: 'Use a full https:// link.' };
        const row = find(D.Settings, 'key', 'academyUrl');
        if (row) update_('Settings', row, { value: url }); else append_('Settings', { key: 'academyUrl', value: url });
        break;
      }
      case 'updateBooking': {
        const b = find(D.Bookings, 'bid', p.bid); if (!b) return { error: 'Booking not found.' };
        const q = p.patch || {}, patch = {};
        if (['confirmed', 'attended', 'noshow', 'cancelled'].indexOf(q.status) >= 0) patch.status = q.status;
        if (Array.isArray(q.seats)) patch.seats = q.seats.map(Number).filter(function (n) { return n > 0; }).join(',');
        if (q.marked) patch.marked = String(q.marked);
        update_('Bookings', b, patch);
        break;
      }
      case 'releaseSeat': {
        const n = +p.n;
        const b = D.Bookings.filter(function (x) { return x.sid === String(p.sid) && x.status !== 'cancelled' && seatsOf_(x).indexOf(n) >= 0; })[0];
        if (!b) break;
        const ns = seatsOf_(b).filter(function (x) { return x !== n; });
        update_('Bookings', b, { seats: ns.join(','), status: ns.length ? b.status : 'cancelled' });
        break;
      }
      case 'upsertCert': {
        const c = p.cert || {}, tok = String(p.token || '');
        if (!validTok_(tok)) return { error: 'Unknown client.' };
        const o = { cid: String(c.cid || rid_('LRC-', 8)), token: tok, name: String(c.name || '').slice(0, 80), company: String(c.company || '').slice(0, 120), program: c.program === 'admin' ? 'admin' : 'user', issued: String(c.issued || today_()), status: c.status === 'revoked' ? 'revoked' : 'issued', at: String(c.at || Date.now()) };
        const row = find(D.Certificates, 'cid', o.cid);
        if (row) update_('Certificates', row, o); else append_('Certificates', o);
        break;
      }
      default: return { error: 'Unknown action.' };
    }
    SpreadsheetApp.flush();
    invalidate_();
    return { ok: true };
  } finally { lock.releaseLock(); }
}
