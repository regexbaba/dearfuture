import { handleGetLetterStatus } from '../../../server/core/handlers.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }
  try {
    const id = Array.isArray(req.query.id) ? req.query.id[0] : req.query.id;
    const out = await handleGetLetterStatus(id);
    return res.status(out.status).json(out.body);
  } catch {
    return res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
}
