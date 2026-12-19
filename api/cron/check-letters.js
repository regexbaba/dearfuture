import { handleScheduledCheck, verifyCronAuth } from '../../server/core/handlers.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }
  if (!verifyCronAuth(req.headers.authorization, process.env.CRON_SECRET)) {
    return res.status(401).json({ error: 'UNAUTHORIZED' });
  }
  try {
    const out = await handleScheduledCheck();
    return res.status(out.status).json(out.body);
  } catch {
    return res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
}
