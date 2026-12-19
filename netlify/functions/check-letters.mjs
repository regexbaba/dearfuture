import { handleScheduledCheck } from '../../server/core/handlers.js';

// Daily check at 09:00 UTC (change to '0 * * * *' for hourly checks)
export const config = {
  schedule: '0 9 * * *',
};

export default async () => {
  const out = await handleScheduledCheck();
  return new Response(JSON.stringify(out.body), {
    status: out.status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
};
