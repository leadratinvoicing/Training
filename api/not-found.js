// Any /api/... path that isn't a real function lands here (see vercel.json).
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(404).json({ ok: false, error: 'Not found' });
}
