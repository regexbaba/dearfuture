/**
 * Date selection and UTC locking helpers.
 * Pure functions shared between browser UI, tests, and validation logic.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

/**
 * Format a Date object as local calendar YYYY-MM-DD.
 * @param {Date} date
 * @returns {string}
 */
export function toLocalDateString(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Earliest selectable opening date string (tomorrow in local timezone).
 * Past dates and today are disallowed.
 * @param {Date} [now]
 * @returns {string} YYYY-MM-DD
 */
export function getMinUnlockDateString(now = new Date()) {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return toLocalDateString(tomorrow);
}

/**
 * Compute a future local date string by adding months (clamping end-of-month safely).
 * e.g., Jan 31 + 1 month -> Feb 28 (or Feb 29 on leap years).
 * @param {number} monthsToAdd
 * @param {Date} [now]
 * @returns {string} YYYY-MM-DD
 */
export function addMonthsDateString(monthsToAdd, now = new Date()) {
  const targetYear = now.getFullYear();
  const targetMonth = now.getMonth() + monthsToAdd;
  const origDay = now.getDate();

  const lastDayOfTarget = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(origDay, lastDayOfTarget);

  const result = new Date(targetYear, targetMonth, clampedDay);
  const minStr = getMinUnlockDateString(now);
  const resStr = toLocalDateString(result);
  return resStr < minStr ? minStr : resStr;
}

/**
 * Validate whether a YYYY-MM-DD string represents a real calendar date.
 * Rejects impossible dates like 2027-02-29 or 2026-04-31.
 * @param {string} dateStr
 * @returns {boolean}
 */
export function isValidCalendarDate(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Convert a selected YYYY-MM-DD date string to canonical UTC midnight ISO-8601.
 * Using local calendar midnight converted to UTC ensures a letter opens on the
 * start of the user's chosen day in their timezone.
 *
 * If `useUtcMidnight` is true, interprets YYYY-MM-DD directly as 00:00:00.000Z.
 *
 * @param {string} dateStr
 * @param {Object} [options]
 * @param {boolean} [options.useUtcMidnight]
 * @returns {string} ISO-8601 UTC string
 */
export function dateStringToUnlockIso(dateStr, { useUtcMidnight = false } = {}) {
  if (!isValidCalendarDate(dateStr)) {
    throw new Error('INVALID_DATE');
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  if (useUtcMidnight) {
    return new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0)).toISOString();
  }
  return new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
}

/**
 * Validate that a chosen date string is strictly in the future (tomorrow or later).
 * @param {string} dateStr
 * @param {Date} [now]
 * @returns {{ valid: boolean, reason?: string }}
 */
export function validateUnlockDateString(dateStr, now = new Date()) {
  if (!isValidCalendarDate(dateStr)) {
    return { valid: false, reason: 'INVALID_DATE' };
  }
  const minStr = getMinUnlockDateString(now);
  if (dateStr < minStr) {
    return { valid: false, reason: 'PAST_OR_TODAY' };
  }
  return { valid: true };
}

/**
 * Core lock predicate: returns true only when `serverNow >= unlockAt`.
 * Accepts ISO-8601 strings, Date objects, or epoch milliseconds.
 *
 * @param {string|Date|number} unlockAt
 * @param {string|Date|number} [serverNow]
 * @returns {boolean}
 */
export function isLetterUnlocked(unlockAt, serverNow = Date.now()) {
  const unlockMs = toEpochMs(unlockAt);
  const nowMs = toEpochMs(serverNow);
  if (Number.isNaN(unlockMs) || Number.isNaN(nowMs)) {
    return false;
  }
  return nowMs >= unlockMs;
}

/**
 * Remaining milliseconds until unlockAt (clamped at 0).
 */
export function getRemainingMs(unlockAt, serverNow = Date.now()) {
  const unlockMs = toEpochMs(unlockAt);
  const nowMs = toEpochMs(serverNow);
  if (Number.isNaN(unlockMs) || Number.isNaN(nowMs)) {
    return 0;
  }
  return Math.max(0, unlockMs - nowMs);
}

/**
 * Break down remaining milliseconds into days, hours, minutes, seconds.
 */
export function getCountdownParts(remainingMs) {
  const safe = Math.max(0, Math.floor(remainingMs));
  const days = Math.floor(safe / DAY_MS);
  const hours = Math.floor((safe % DAY_MS) / HOUR_MS);
  const minutes = Math.floor((safe % HOUR_MS) / MINUTE_MS);
  const seconds = Math.floor((safe % MINUTE_MS) / 1000);
  return { days, hours, minutes, seconds, totalMs: safe };
}

function toEpochMs(value) {
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'string') return Date.parse(value);
  return Number.NaN;
}
