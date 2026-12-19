import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getMinUnlockDateString,
  addMonthsDateString,
  isValidCalendarDate,
  validateUnlockDateString,
  dateStringToUnlockIso,
  isLetterUnlocked,
  getRemainingMs,
  getCountdownParts,
} from '../src/core/dateLock.js';
import {
  handleCreateLetter,
  handleGetLetterStatus,
  handleOpenLetter,
  handleScheduledCheck,
  verifyCronAuth,
} from '../server/core/handlers.js';
import { getStore } from '../server/core/storage.js';
import { generateLetterId } from '../src/core/crypto.js';

test('getMinUnlockDateString returns tomorrow', () => {
  const now = new Date(2026, 11, 20, 12, 0, 0); // Dec 20, 2026
  assert.equal(getMinUnlockDateString(now), '2026-12-21');
});

test('validateUnlockDateString rejects past dates, today, and impossible dates', () => {
  const now = new Date(2026, 11, 20, 12, 0, 0);
  assert.deepEqual(validateUnlockDateString('2026-12-19', now), { valid: false, reason: 'PAST_OR_TODAY' });
  assert.deepEqual(validateUnlockDateString('2026-12-20', now), { valid: false, reason: 'PAST_OR_TODAY' });
  assert.deepEqual(validateUnlockDateString('2026-12-21', now), { valid: true });
  assert.deepEqual(validateUnlockDateString('2027-02-29', now), { valid: false, reason: 'INVALID_DATE' });
  assert.deepEqual(validateUnlockDateString('2028-02-29', now), { valid: true });
});

test('isValidCalendarDate validates leap years and month lengths', () => {
  assert.equal(isValidCalendarDate('2028-02-29'), true);
  assert.equal(isValidCalendarDate('2027-02-29'), false);
  assert.equal(isValidCalendarDate('2026-04-31'), false);
  assert.equal(isValidCalendarDate('not-a-date'), false);
});

test('addMonthsDateString clamps end-of-month dates properly', () => {
  const jan31NonLeap = new Date(2027, 0, 31, 12, 0, 0);
  assert.equal(addMonthsDateString(1, jan31NonLeap), '2027-02-28');

  const jan31Leap = new Date(2028, 0, 31, 12, 0, 0);
  assert.equal(addMonthsDateString(1, jan31Leap), '2028-02-29');
});

test('isLetterUnlocked enforces exact UTC boundary (-1ms locked, 0ms unlocked, +1ms unlocked)', () => {
  const unlockAt = '2027-01-01T00:00:00.000Z';
  const unlockMs = Date.parse(unlockAt);

  assert.equal(isLetterUnlocked(unlockAt, unlockMs - 1), false);
  assert.equal(isLetterUnlocked(unlockAt, unlockMs), true);
  assert.equal(isLetterUnlocked(unlockAt, unlockMs + 1), true);
  assert.equal(isLetterUnlocked('invalid', unlockMs), false);
});

test('getRemainingMs and getCountdownParts compute accurate breakdown', () => {
  const nowMs = Date.parse('2027-01-01T00:00:00.000Z');
  const target = '2027-01-03T02:03:04.000Z';
  const rem = getRemainingMs(target, nowMs);
  assert.deepEqual(getCountdownParts(rem), {
    days: 2,
    hours: 2,
    minutes: 3,
    seconds: 4,
    totalMs: rem,
  });
  assert.equal(getRemainingMs(target, Date.parse(target) + 5000), 0);
});

test('dateStringToUnlockIso converts cleanly to UTC ISO-8601', () => {
  assert.equal(
    dateStringToUnlockIso('2027-05-10', { useUtcMidnight: true }),
    '2027-05-10T00:00:00.000Z',
  );
});

test('server handlers NEVER expose ciphertext before unlockAt and send reminder once', async () => {
  const store = getStore({});
  const nowMs = Date.parse('2026-12-20T09:00:00.000Z');
  const unlockAt = '2027-01-15T00:00:00.000Z';
  const unlockMs = Date.parse(unlockAt);
  const id = generateLetterId();

  const fakeEnvelope = {
    version: 1,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: 'c2FsdA==' },
    letter: { iv: 'aXY=', ciphertext: 'c2VjcmV0' },
    attachment: null,
  };

  // Reject past date
  const badRes = await handleCreateLetter(
    { id: generateLetterId(), unlockAt: '2026-12-19T00:00:00.000Z', envelope: fakeEnvelope },
    { store, nowMs },
  );
  assert.equal(badRes.status, 400);

  // Create valid letter with email reminder
  const createRes = await handleCreateLetter(
    {
      id,
      unlockAt,
      openDate: '2027-01-15',
      lang: 'tr',
      hasAttachment: false,
      reminderEmail: 'user@example.com',
      envelope: fakeEnvelope,
    },
    { store, nowMs },
  );
  assert.equal(createRes.status, 201);

  // Before unlock: status exposes ONLY metadata (no envelope/email)
  const statusLocked = await handleGetLetterStatus(id, { store, nowMs });
  assert.equal(statusLocked.status, 200);
  assert.equal(statusLocked.body.isUnlocked, false);
  assert.equal('envelope' in statusLocked.body, false);
  assert.equal('reminderEmail' in statusLocked.body, false);

  // Before unlock: open endpoint returns 403 LOCKED with ZERO ciphertext
  const openLocked = await handleOpenLetter(id, { store, nowMs: unlockMs - 1 });
  assert.equal(openLocked.status, 403);
  assert.equal(openLocked.body.error, 'LOCKED');
  assert.equal('envelope' in openLocked.body, false);

  // Cron before unlock sends nothing
  const sentEmails = [];
  const sendStub = async (msg) => {
    sentEmails.push(msg);
    return { sent: true };
  };
  const cronEarly = await handleScheduledCheck({
    store,
    env: { PUBLIC_BASE_URL: 'https://dear.example' },
    nowMs: unlockMs - 1000,
    sendEmailFn: sendStub,
  });
  assert.equal(cronEarly.body.notified, 0);
  assert.equal(sentEmails.length, 0);

  // Cron at unlock sends exactly one email containing no letter content
  const cronDue = await handleScheduledCheck({
    store,
    env: { PUBLIC_BASE_URL: 'https://dear.example' },
    nowMs: unlockMs,
    sendEmailFn: sendStub,
  });
  assert.equal(cronDue.body.notified, 1);
  assert.equal(sentEmails[0].to, 'user@example.com');
  assert.equal(sentEmails[0].lang, 'tr');
  assert.ok(sentEmails[0].openUrl.includes(id));

  // Second cron run is idempotent
  const cronRepeat = await handleScheduledCheck({
    store,
    env: { PUBLIC_BASE_URL: 'https://dear.example' },
    nowMs: unlockMs + 3600_000,
    sendEmailFn: sendStub,
  });
  assert.equal(cronRepeat.body.notified, 0);
  assert.equal(sentEmails.length, 1);

  // After unlock: open endpoint returns encrypted envelope
  const openReady = await handleOpenLetter(id, { store, nowMs: unlockMs });
  assert.equal(openReady.status, 200);
  assert.deepEqual(openReady.body.envelope, fakeEnvelope);
});

test('verifyCronAuth uses strict bearer secret matching', () => {
  assert.equal(verifyCronAuth('Bearer supersecret', 'supersecret'), true);
  assert.equal(verifyCronAuth('Bearer wrong', 'supersecret'), false);
  assert.equal(verifyCronAuth('', 'supersecret'), false);
  assert.equal(verifyCronAuth('Bearer any', ''), false);
});
