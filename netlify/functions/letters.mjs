import { handleCreateLetter } from '../../server/core/handlers.js';

export default async (request) => {
  if (request.method !== 'POST') {
    return jsonResponse(405, { error: 'METHOD_NOT_ALLOWED' });
  }
  try {
    const raw = await request.text();
    const out = await handleCreateLetter(raw);
    return jsonResponse(out.status, out.body);
  } catch {
    return jsonResponse(500, { error: 'INTERNAL_ERROR' });
  }
};

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
