/**
 * Server-side date-lock gate. Uses ONLY server UTC time.
 */

export function isServerUnlocked(unlockAtIso, serverNowMs = Date.now()) {
  const unlockMs = Date.parse(unlockAtIso);
  if (Number.isNaN(unlockMs)) return false;
  return serverNowMs >= unlockMs;
}

export function isValidFutureUnlockIso(unlockAtIso, serverNowMs = Date.now()) {
  if (typeof unlockAtIso !== 'string') return false;
  const unlockMs = Date.parse(unlockAtIso);
  if (Number.isNaN(unlockMs)) return false;
  // Must be at least 5 minutes in the future to reject past/immediate timestamps
  return unlockMs > serverNowMs + 5 * 60 * 1000;
}

export function isValidLetterId(id) {
  return (
    typeof id === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
  );
}
