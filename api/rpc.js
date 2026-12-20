import { getCore } from './_lib/store.js';

const FNS = ['api_state', 'api_login', 'api_session', 'api_book', 'api_admin', 'api_doc', 'api_email'];

/** Client IP as Vercel reports it (first x-forwarded-for entry). */
function clientIp(req) {
  const xf = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  return xf || String(req.headers?.['x-real-ip'] || '') || req.socket?.remoteAddress || 'unknown';
}

// POST {"fn": "api_state" | "api_login" | "api_session" | "api_book" | "api_admin" | "api_doc" | "api_email", "args": [...]}
// → {"ok": true, "result": ...} or {"ok": false, "error": "..."}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Use POST' });
  try {
    let body = req.body;
    if (typeof body === 'string') body = JSON.parse(body || '{}');
    if (Buffer.isBuffer(body)) body = JSON.parse(body.toString('utf8') || '{}');
    body = body || {};
    if (!FNS.includes(body.fn)) throw new Error('Unknown function');
    let args = Array.isArray(body.args) ? body.args : [];
    // The login rate limit keys on the request's IP, set here so the browser can't choose it.
    if (body.fn === 'api_login') args = [args[0], clientIp(req)];
    const core = getCore();
    const result = await core[body.fn](...args);
    res.status(200).json({ ok: true, result });
  } catch (err) {
    res.status(200).json({ ok: false, error: String((err && err.message) || err) });
  }
}
