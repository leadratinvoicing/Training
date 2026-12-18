import { getCore } from './_lib/store.js';

const FNS = ['api_state', 'api_login', 'api_session', 'api_book', 'api_admin'];

// POST {"fn": "api_state" | "api_login" | "api_session" | "api_book" | "api_admin", "args": [...]}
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
    const core = getCore();
    const result = await core[body.fn](...(Array.isArray(body.args) ? body.args : []));
    res.status(200).json({ ok: true, result });
  } catch (err) {
    res.status(200).json({ ok: false, error: String((err && err.message) || err) });
  }
}
