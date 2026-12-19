/**
 * Client API helpers for talking to Dear Future serverless functions.
 * Works identically against local Vite middleware, Vercel, and Netlify.
 */

export async function createLetterRequest(payload) {
  const res = await fetch('/api/letters', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await safeJson(res);
  if (!res.ok) {
    const err = new Error(data?.error || 'REQUEST_FAILED');
    err.status = res.status;
    err.details = data;
    throw err;
  }
  return data;
}

export async function fetchLetterStatus(id) {
  const res = await fetch(`/api/letters/${encodeURIComponent(id)}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  const data = await safeJson(res);
  if (!res.ok) {
    const err = new Error(data?.error || 'REQUEST_FAILED');
    err.status = res.status;
    err.details = data;
    throw err;
  }
  return data;
}

export async function fetchEncryptedLetter(id) {
  const res = await fetch(`/api/letters/${encodeURIComponent(id)}/open`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  const data = await safeJson(res);
  if (!res.ok) {
    const err = new Error(data?.error || 'REQUEST_FAILED');
    err.status = res.status;
    err.details = data;
    throw err;
  }
  return data;
}

async function safeJson(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}
