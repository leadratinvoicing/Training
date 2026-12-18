/* eslint-disable */
// Data adapter for the page logic in app.js.
import { api } from '../api.js';

export function installAdapter() {
/* Data adapter: gives the page a claude.use("db"|"user"|"downloads") interface,
   backed by the /api/rpc endpoint (Vercel function + Firebase Firestore). */
window.claude = (function () {
  var run = function (fn) { return api.apply(null, arguments); };
  var CH = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  var token = null, pw = null;
  try { token = localStorage.getItem('lr_token'); } catch (e) {}
  if (!token || !/^[A-Za-z0-9]{24}$/.test(token)) {
    token = Array.from(crypto.getRandomValues(new Uint8Array(24)), function (x) { return CH[x % CH.length]; }).join('');
    try { localStorage.setItem('lr_token', token); } catch (e) {}
  }
  /* Trainer session: a signed, expiring token from api_login (never the password itself). */
  var SKEY = 'lr_admin_session';
  try { sessionStorage.removeItem('lr_admin'); } catch (e) {} // old builds stored the raw password here
  try { var sv = JSON.parse(localStorage.getItem(SKEY) || 'null'); if (sv && sv.token && +sv.exp > Date.now()) pw = sv.token; else localStorage.removeItem(SKEY); } catch (e) {}
  function saveSession(r) { pw = r.token; try { localStorage.setItem(SKEY, JSON.stringify({ token: r.token, exp: r.exp })); } catch (e) {} }
  function clearSession() { pw = null; try { localStorage.removeItem(SKEY); } catch (e) {} }

  var L = { sessions: new Set(), seats: new Set(), config: new Set(), mine: new Set(), accounts: new Set() };
  var META = { fromCache: false, hasPendingWrites: false };
  var sDoc = function (id, x) { return { id: id, exists: !!x, data: function () { return x ? JSON.parse(JSON.stringify(x)) : undefined; }, metadata: META }; };
  var sCol = function (a) { return { docs: a, size: a.length, empty: !a.length, docChanges: function () { return []; }, metadata: META }; };
  var last = null, busy = false, again = false, kickT = 0;

  function deliver(key, f) {
    var st = last; if (!st) return;
    if (key === 'sessions') f(sCol(st.sessions.map(function (s) { return sDoc(s.id, s); })));
    if (key === 'seats') f(sCol(st.seats.map(function (x) { return sDoc(x.sid + '--' + x.n, x); })));
    if (key === 'config') f(sDoc('settings', st.config));
    if (key === 'mine') f(sDoc(token, st.mine));
    if (key === 'accounts' && st.accounts) f(sCol(st.accounts.map(function (a) { return sDoc(a.uid, a); })));
  }
  async function refresh() {
    if (busy) { again = true; return; }
    busy = true;
    try {
      last = await run('api_state', token, pw || '');
      Object.keys(L).forEach(function (k) { L[k].forEach(function (f) { try { deliver(k, f); } catch (e) { console.error(e); } }); });
    } catch (e) { console.warn('refresh failed', e); }
    finally { busy = false; if (again) { again = false; refresh(); } }
  }
  function kick() { clearTimeout(kickT); kickT = setTimeout(refresh, 30); }
  setInterval(function () { if (!document.hidden) refresh(); }, 15000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });

  function listen(key, next) { L[key].add(next); if (last) deliver(key, next); kick(); return function () { L[key].delete(next); }; }
  function keyOfDoc(path) { return path === 'config/settings' ? 'config' : path === 'bookings/' + token ? 'mine' : null; }
  function keyOfCol(path) { return path === 'bookings' ? 'accounts' : (path === 'sessions' || path === 'seats') ? path : null; }

  async function admin(action, payload) {
    var r = await run('api_admin', pw || '', action, payload);
    if (r && r.code === 'session') { clearSession(); alert(r.error); location.href = '/admin'; }
    if (r && r.error) throw { code: 'invalid_argument', message: r.error };
    return r;
  }
  async function write(path, op, data) {
    var i = path.indexOf('/'), col = path.slice(0, i), id = path.slice(i + 1);
    if (col === 'sessions') await admin(op === 'delete' ? 'deleteSession' : op === 'set' ? 'saveSession' : 'updateSession', { id: id, data: data });
    else if (col === 'config') await admin('setConfig', data || {});
    else if (col === 'seats') { var k = id.lastIndexOf('--'); await admin('releaseSeat', { sid: id.slice(0, k), n: +id.slice(k + 2) }); }
    else if (col === 'bookings') {
      var d = data || {};
      for (var b in (d.items || {})) await admin('updateBooking', { bid: b, patch: d.items[b] });
      for (var c in (d.certs || {})) await admin('upsertCert', { token: id, cert: d.certs[c] });
    } else throw { code: 'invalid_argument', message: 'Unsupported write' };
    await refresh();
  }
  function docRef(path) {
    return {
      id: path.split('/').pop(), path: path,
      onSnapshot: function (next, err) { var k = keyOfDoc(path); if (!k) { if (err) err({ code: 'invalid_argument', message: 'Unsupported' }); return function () {}; } return listen(k, next); },
      get: async function () { await refresh(); if (path === 'bookings/' + token) return sDoc(token, last && last.mine); if (path === 'config/settings') return sDoc('settings', last && last.config); var s = path.indexOf('sessions/') === 0 && last && last.sessions.filter(function (x) { return x.id === path.slice(9); })[0]; return sDoc(path.split('/').pop(), s || null); },
      set: function (d) { return write(path, 'set', d); },
      update: function (d) { return write(path, 'update', d); },
      delete: function () { return write(path, 'delete'); }
    };
  }
  var db = {
    doc: docRef,
    collection: function (path) { return { path: path, onSnapshot: function (next, err) { var k = keyOfCol(path); if (!k) { if (err) err({ code: 'invalid_argument', message: 'Unsupported' }); return function () {}; } return listen(k, next); }, doc: function (id) { return docRef(path + '/' + id); } }; },
    book: async function (p) { var r = await run('api_book', token, p); await refresh(); return r; }
  };

  /* Trainer sign-in: open /admin (or any page with ?admin=1). A valid saved session signs in automatically. */
  var adminReady = new Promise(function (resolve) {
    var wants = false;
    try { wants = /^\/admin\/?$/.test(location.pathname) || new URLSearchParams(location.search).has('admin'); } catch (e) {}
    if (pw) return run('api_session', pw).then(function (r) {
      if (r && r.ok) return resolve(true);
      clearSession(); if (wants) ask(resolve); else resolve(false);
    }, function () { resolve(false); });
    if (wants) ask(resolve); else resolve(false);
  });
  function ask(resolve) {
    var show = function () {
      var o = document.createElement('div');
      o.className = 'ov'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.style.zIndex = 60;
      o.innerHTML = '<form class="dlg" style="width:min(440px,100%)"><div class="dlg-h"><h2>Trainer admin sign in</h2></div><div class="dlg-b"><p class="mut" style="margin:0">Enter the trainer password to manage sessions, attendance and certificates. You stay signed in on this device for 12 hours.</p><label class="f">Admin password<input type="password" required autocomplete="current-password"></label><p class="err" role="alert"></p><div class="btns"><button class="btn pri" type="submit">Sign in</button><button class="btn" type="button">Continue as client</button></div></div></form>';
      document.body.appendChild(o);
      var inp = o.querySelector('input'), err = o.querySelector('.err'); inp.focus();
      o.querySelector('button[type=button]').onclick = function () { o.remove(); resolve(false); };
      o.querySelector('form').onsubmit = function (e) {
        e.preventDefault(); err.textContent = 'Checking…';
        run('api_login', inp.value).then(function (r) {
          if (!r || !r.ok || !r.token) { err.textContent = 'Wrong password.'; inp.select(); return; }
          saveSession(r);
          o.remove(); resolve(true); refresh();
        }, function (x) { err.textContent = (x && x.message && /password is not set up/.test(x.message)) ? x.message : 'Could not reach the server. Try again.'; });
      };
    };
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
  }
  var user = {
    id: async function () { return token; },
    canEdit: function () { return adminReady; },
    can: async function () { return true; },
    isOwner: async function () { return false; },
    signOut: function () { clearSession(); location.href = '/'; }
  };
  var downloads = {
    save: async function (o) {
      var b = o.data instanceof Blob ? o.data : new Blob([o.data], { type: /\.ics$/.test(o.filename) ? 'text/calendar' : 'application/octet-stream' });
      var u = URL.createObjectURL(b), a = document.createElement('a');
      a.href = u; a.download = o.filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 5000);
      return { status: 'saved' };
    }
  };
  return { use: async function (n) { return n === 'db' ? db : n === 'user' ? user : n === 'downloads' ? downloads : null; } };
})();
}
