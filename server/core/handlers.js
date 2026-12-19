/**
 * Platform-agnostic API handlers shared by Vercel, Netlify, and Vite local dev.
 * Every handler returns { status, body }.
 */

import { timingSafeEqual } from 'node:crypto';
import { getStore } from './storage.js';
import { isServerUnlocked, isValidFutureUnlockIso, isValidLetterId } from './dateGate.js';
import { sendUnlockReminderEmail } from './email.js';

const MAX_BODY_CHARS = 3_200_000; // ~3.2 MB JSON ceiling (safe for serverless body limits)
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEnvelopeShape(envelope) {
  return Boolean(
    envelope &&
      envelope.version === 1 &&
      envelope.kdf &&
      typeof envelope.kdf.salt === 'string' &&
      typeof envelope.kdf.iterations === 'number' &&
      envelope.kdf.iterations >= 100_000 &&
      envelope.letter &&
      typeof envelope.letter.iv === 'string' &&
      typeof envelope.letter.ciphertext === 'string',
  );
}

/**
 * POST /api/letters
 */
export async function handleCreateLetter(rawBody, { store = getStore(), nowMs = Date.now() } = {}) {
  const serializedLength = typeof rawBody === 'string' ? rawBody.length : JSON.stringify(rawBody || {}).length;
  if (serializedLength > MAX_BODY_CHARS) {
    return { status: 413, body: { error: 'PAYLOAD_TOO_LARGE' } };
  }

  let body;
  try {
    body = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
  } catch {
    return { status: 400, body: { error: 'INVALID_JSON' } };
  }

  const { id, unlockAt, openDate, lang = 'en', hasAttachment = false, reminderEmail = null, envelope } = body || {};

  if (!isValidLetterId(id)) {
    return { status: 400, body: { error: 'INVALID_ID' } };
  }
  if (!isValidFutureUnlockIso(unlockAt, nowMs)) {
    return { status: 400, body: { error: 'INVALID_UNLOCK_DATE' } };
  }
  if (!isValidEnvelopeShape(envelope)) {
    return { status: 400, body: { error: 'INVALID_ENVELOPE' } };
  }

  const existing = await store.getMeta(id);
  if (existing) {
    return { status: 409, body: { error: 'ALREADY_EXISTS' } };
  }

  const safeEmail =
    typeof reminderEmail === 'string' && reminderEmail.trim() && EMAIL_RE.test(reminderEmail.trim())
      ? reminderEmail.trim().slice(0, 254)
      : null;

  const safeLang = typeof lang === 'string' && /^[a-z]{2}$/i.test(lang) ? lang.toLowerCase() : 'en';
  const safeOpenDate =
    typeof openDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(openDate)
      ? openDate
      : unlockAt.slice(0, 10);

  const meta = {
    id,
    unlockAt: new Date(Date.parse(unlockAt)).toISOString(),
    openDate: safeOpenDate,
    lang: safeLang,
    hasAttachment: Boolean(hasAttachment && envelope.attachment),
    createdAt: new Date(nowMs).toISOString(),
  };

  const reminder = safeEmail
    ? {
        email: safeEmail,
        lang: safeLang,
        openDate: safeOpenDate,
        notifiedAt: null,
      }
    : null;

  await store.saveLetter({ meta, envelope, reminder });

  return {
    status: 201,
    body: {
      id: meta.id,
      unlockAt: meta.unlockAt,
      openDate: meta.openDate,
      hasAttachment: meta.hasAttachment,
    },
  };
}

/**
 * GET /api/letters/:id
 * Returns ONLY non-sensitive metadata — NEVER encrypted letter content.
 */
export async function handleGetLetterStatus(id, { store = getStore(), nowMs = Date.now() } = {}) {
  if (!isValidLetterId(id)) {
    return { status: 404, body: { error: 'NOT_FOUND' } };
  }

  const meta = await store.getMeta(id);
  if (!meta) {
    return { status: 404, body: { error: 'NOT_FOUND' } };
  }

  const unlocked = isServerUnlocked(meta.unlockAt, nowMs);
  return {
    status: 200,
    body: {
      id: meta.id,
      unlockAt: meta.unlockAt,
      openDate: meta.openDate,
      hasAttachment: Boolean(meta.hasAttachment),
      createdAt: meta.createdAt,
      isUnlocked: unlocked,
      serverNow: new Date(nowMs).toISOString(),
    },
  };
}

/**
 * GET /api/letters/:id/open
 * STRICT server-side gate: refuses to send even ciphertext before unlockAt.
 */
export async function handleOpenLetter(id, { store = getStore(), nowMs = Date.now() } = {}) {
  if (!isValidLetterId(id)) {
    return { status: 404, body: { error: 'NOT_FOUND' } };
  }

  const meta = await store.getMeta(id);
  if (!meta) {
    return { status: 404, body: { error: 'NOT_FOUND' } };
  }

  if (!isServerUnlocked(meta.unlockAt, nowMs)) {
    return {
      status: 403,
      body: {
        error: 'LOCKED',
        unlockAt: meta.unlockAt,
        serverNow: new Date(nowMs).toISOString(),
        remainingMs: Math.max(0, Date.parse(meta.unlockAt) - nowMs),
      },
    };
  }

  const envelope = await store.getEnvelope(id);
  if (!envelope) {
    return { status: 404, body: { error: 'NOT_FOUND' } };
  }

  return {
    status: 200,
    body: {
      id: meta.id,
      unlockAt: meta.unlockAt,
      openDate: meta.openDate,
      serverNow: new Date(nowMs).toISOString(),
      envelope,
    },
  };
}

/**
 * Scheduled job handler: finds due letters and sends optional one-time email reminders.
 */
export async function handleScheduledCheck({
  store = getStore(),
  env = process.env,
  nowMs = Date.now(),
  sendEmailFn = sendUnlockReminderEmail,
} = {}) {
  const dueIds = await store.listDueReminderIds(nowMs);
  const baseUrl = (env.PUBLIC_BASE_URL || '').replace(/\/+$/, '');
  const nowIso = new Date(nowMs).toISOString();

  let checked = 0;
  let notified = 0;
  let skipped = 0;

  for (const id of dueIds) {
    checked += 1;
    const reminder = await store.getReminder(id);
    if (!reminder || reminder.notifiedAt || !reminder.email) {
      await store.markReminderNotified(id, nowIso);
      skipped += 1;
      continue;
    }

    const openUrl = `${baseUrl}/?letter=${encodeURIComponent(id)}&open=${encodeURIComponent(reminder.openDate || '')}`;
    const result = await sendEmailFn({
      to: reminder.email,
      openUrl,
      lang: reminder.lang || 'en',
      env,
    });

    if (result.sent) {
      await store.markReminderNotified(id, nowIso);
      notified += 1;
    } else if (result.reason === 'RESEND_NOT_CONFIGURED') {
      // Do not drop reminder if email provider isn't configured yet
      skipped += 1;
    } else {
      skipped += 1;
    }
  }

  return {
    status: 200,
    body: {
      ok: true,
      checked,
      notified,
      skipped,
      serverNow: nowIso,
    },
  };
}

/**
 * Constant-time check for Authorization: Bearer <CRON_SECRET>.
 */
export function verifyCronAuth(authHeader, secret) {
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(authHeader || '');
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}
