import { handleCreateLetter } from '../../server/core/handlers.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }
  try {
    const out = await handleCreateLetter(req.body);
    return res.status(out.status).json(out.body);
  } catch {
    return res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
}
