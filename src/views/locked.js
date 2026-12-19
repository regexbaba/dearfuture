import { el, createEnvelopeVisual, createIcon } from './dom.js';
import { t, formatDate, formatNumber } from '../i18n/index.js';
import { getCountdownParts, getRemainingMs } from '../core/dateLock.js';
import {
  isNotificationSupported,
  getNotificationPermission,
  requestNotificationPermission,
  saveBrowserReminder,
  hasBrowserReminder,
} from '../core/notifications.js';

export function renderLocked({ meta, serverClockOffsetMs, onUnlocked, onWriteNew }) {
  const unlockAt = meta.unlockAt;
  const openDateStr = unlockAt.slice(0, 10);
  const formattedDate = formatDate(unlockAt);

  const daysVal = el('span', { className: 'countdown-value' }, '0');
  const hoursVal = el('span', { className: 'countdown-value' }, '00');
  const minsVal = el('span', { className: 'countdown-value' }, '00');
  const secsVal = el('span', { className: 'countdown-value' }, '00');

  const countdownGrid = el(
    'div',
    {
      className: 'countdown-grid',
      role: 'timer',
      'aria-label': t('locked.countdownAria'),
    },
    el('div', { className: 'countdown-cell' }, daysVal, el('span', { className: 'countdown-label' }, t('locked.days'))),
    el('div', { className: 'countdown-cell' }, hoursVal, el('span', { className: 'countdown-label' }, t('locked.hours'))),
    el('div', { className: 'countdown-cell' }, minsVal, el('span', { className: 'countdown-label' }, t('locked.minutes'))),
    el('div', { className: 'countdown-cell' }, secsVal, el('span', { className: 'countdown-label' }, t('locked.seconds'))),
  );

  let intervalId = null;

  function tick() {
    const estimatedServerNow = Date.now() + serverClockOffsetMs;
    const rem = getRemainingMs(unlockAt, estimatedServerNow);
    const parts = getCountdownParts(rem);
    daysVal.textContent = formatNumber(parts.days);
    hoursVal.textContent = String(parts.hours).padStart(2, '0');
    minsVal.textContent = String(parts.minutes).padStart(2, '0');
    secsVal.textContent = String(parts.seconds).padStart(2, '0');

    if (rem <= 0) {
      if (intervalId) clearInterval(intervalId);
      onUnlocked();
    }
  }

  tick();
  intervalId = setInterval(tick, 1000);

  const reminderStatus = el('p', {
    className: 'status-banner',
    role: 'status',
    'aria-live': 'polite',
  });

  const savedAlready = hasBrowserReminder(meta.id) && getNotificationPermission() === 'granted';
  if (savedAlready) {
    reminderStatus.textContent = t('locked.reminderSaved');
  }

  const controls = [];
  if (isNotificationSupported() && !savedAlready) {
    controls.push(
      el(
        'button',
        {
          type: 'button',
          className: 'btn btn-olive',
          onClick: async () => {
            const perm = await requestNotificationPermission();
            if (perm === 'granted') {
              saveBrowserReminder(meta.id, unlockAt);
              reminderStatus.className = 'status-banner';
              reminderStatus.textContent = t('locked.reminderSaved');
            } else {
              reminderStatus.className = 'status-banner is-error';
              reminderStatus.textContent = t('locked.reminderDenied');
            }
          },
        },
        createIcon('bell'),
        t('locked.remindMeButton'),
      ),
    );
  }
  controls.push(
    el(
      'button',
      {
        type: 'button',
        className: 'btn btn-secondary',
        onClick: onWriteNew,
      },
      t('locked.writeNewButton'),
    ),
  );

  const node = el(
    'section',
    { className: 'paper-sheet stack fade-in center-items' },
    el('span', { className: 'eyebrow' }, createIcon('lock'), t('locked.eyebrow')),
    createEnvelopeVisual({ opening: false }),
    el('h1', { className: 'section-title' }, t('locked.title')),
    el('p', { className: 'subtitle' }, t('locked.subtitle', { date: formattedDate })),
    el('span', { className: 'pill pill-mustard' }, t('locked.opensOn', { date: formatDate(openDateStr) })),
    countdownGrid,
    meta.hasAttachment
      ? el('span', { className: 'pill' }, createIcon('photo'), t('locked.attachmentBadge'))
      : null,
    el('div', { className: 'btn-row', style: 'justify-content: center;' }, controls),
    reminderStatus,
  );

  node.cleanup = () => {
    if (intervalId) clearInterval(intervalId);
  };
  return node;
}
