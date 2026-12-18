// Trainer session token (signed by the server, expires after 12 hours). Never the password.
const KEY = 'lr_admin_session';

export function getSession() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && s.token && +s.exp > Date.now()) return s;
    localStorage.removeItem(KEY);
  } catch (e) { /* storage blocked */ }
  return null;
}

export function saveSession({ token, exp }) {
  try { localStorage.setItem(KEY, JSON.stringify({ token, exp })); } catch (e) { /* storage blocked */ }
}

export function clearSession() {
  try { localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ }
}

/** Only same-site paths are allowed as a redirect target after sign-in. */
export function safeNext(next) {
  return typeof next === 'string' && /^\/(?![\/\\])[^\s]*$/.test(next) && !next.startsWith('/admin/login') ? next : '/admin';
}
