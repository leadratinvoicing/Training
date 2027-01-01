import { getCore } from './_lib/store.js';

const QUOTA_MSG = "The booking system has reached today's database limit. It resets at 1:30 PM IST; please try again then.";
const FNS = ['api_state', 'api_login', 'api_session', 'api_staff_signup', 'api_staff_login', 'api_book', 'api_admin', 'api_doc', 'api_email'];

/** Client IP as Vercel reports it (first x-forwarded-for entry). */
function clientIp(req) {
  const xf = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  return xf || String(req.headers?.['x-real-ip'] || '') || req.socket?.remoteAddress || 'unknown';
}

// POST {"fn": "api_state" | "api_login" | "api_session" | "api_staff_signup" | "api_staff_login" | "api_book" | "api_admin" | "api_doc" | "api_email", "args": [...]}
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
    // Sign-in and sign-up rate limits key on the request's IP, set here so the browser can't choose it.
    if (body.fn === 'api_login' || body.fn === 'api_staff_signup') args = [args[0], clientIp(req)];
    if (body.fn === 'api_staff_login') args = [args[0], args[1], clientIp(req)];
    const core = getCore();
    const result = await core[body.fn](...args);
    res.status(200).json({ ok: true, result });
  } catch (err) {
    let error = String((err && err.message) || err);
    // Firestore's daily free quota is used up: say so plainly instead of the raw gRPC error.
    if (/RESOURCE_EXHAUSTED|Quota exceeded/i.test(error)) error = QUOTA_MSG;
    res.status(200).json({ ok: false, error });
  }
}
