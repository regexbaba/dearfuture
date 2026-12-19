/**
 * Vite dev server middleware mounting the exact same handlers from server/core/.
 */

import {
  handleCreateLetter,
  handleGetLetterStatus,
  handleOpenLetter,
  handleScheduledCheck,
} from './handlers.js';

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export function createLocalApiPlugin() {
  return {
    name: 'dear-future-local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || '/', 'http://localhost');
        if (!url.pathname.startsWith('/api/')) {
          next();
          return;
        }

        try {
          if (req.method === 'POST' && url.pathname === '/api/letters') {
            const raw = await readBody(req);
            const out = await handleCreateLetter(raw);
            sendJson(res, out.status, out.body);
            return;
          }

          const openMatch = url.pathname.match(/^\/api\/letters\/([^/]+)\/open$/);
          if (req.method === 'GET' && openMatch) {
            const out = await handleOpenLetter(decodeURIComponent(openMatch[1]));
            sendJson(res, out.status, out.body);
            return;
          }

          const statusMatch = url.pathname.match(/^\/api\/letters\/([^/]+)$/);
          if (req.method === 'GET' && statusMatch) {
            const out = await handleGetLetterStatus(decodeURIComponent(statusMatch[1]));
            sendJson(res, out.status, out.body);
            return;
          }

          if (req.method === 'GET' && url.pathname === '/api/cron/check-letters') {
            const out = await handleScheduledCheck();
            sendJson(res, out.status, out.body);
            return;
          }

          sendJson(res, 404, { error: 'NOT_FOUND' });
        } catch {
          sendJson(res, 500, { error: 'INTERNAL_ERROR' });
        }
      });
    },
  };
}
