/**
 * Browser Notification API wrapper.
 * Stores zero letter content — only non-sensitive reminder flags per letter ID.
 */

const REMINDERS_KEY = 'dear_future_browser_reminders_v1';

export function isNotificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

function readReminders() {
  try {
    const raw = localStorage.getItem(REMINDERS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeReminders(map) {
  try {
    localStorage.setItem(REMINDERS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function saveBrowserReminder(letterId, unlockAt) {
  const map = readReminders();
  map[letterId] = { unlockAt, notified: false };
  writeReminders(map);
}

export function hasBrowserReminder(letterId) {
  const map = readReminders();
  return Boolean(map[letterId]);
}

export function fireUnlockNotification({ letterId, title, body, url }) {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }
  const map = readReminders();
  if (map[letterId]?.notified) {
    return false;
  }
  try {
    const n = new Notification(title, {
      body,
      icon: '/favicon-180.png',
      badge: '/favicon-32.png',
      tag: `dear-future-${letterId}`,
    });
    n.onclick = () => {
      window.focus();
      if (url) window.location.assign(url);
      n.close();
    };
    map[letterId] = { ...(map[letterId] || {}), notified: true };
    writeReminders(map);
    return true;
  } catch {
    return false;
  }
}

/**
 * Check any saved browser reminders that have now reached their opening date.
 */
export function checkDueBrowserReminders(serverNowMs, formatMessage) {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return;
  }
  const map = readReminders();
  for (const [letterId, entry] of Object.entries(map)) {
    if (!entry.notified && entry.unlockAt && Date.parse(entry.unlockAt) <= serverNowMs) {
      const openDate = entry.unlockAt.slice(0, 10);
      const url = `/?letter=${encodeURIComponent(letterId)}&open=${encodeURIComponent(openDate)}`;
      const msg = formatMessage(entry.unlockAt);
      fireUnlockNotification({ letterId, title: msg.title, body: msg.body, url });
    }
  }
}
