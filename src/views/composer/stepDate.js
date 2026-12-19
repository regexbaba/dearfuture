import { el, createIcon } from '../dom.js';
import { t, formatDate } from '../../i18n/index.js';
import {
  getMinUnlockDateString,
  addMonthsDateString,
  validateUnlockDateString,
} from '../../core/dateLock.js';
import {
  isNotificationSupported,
  getNotificationPermission,
  requestNotificationPermission,
} from '../../core/notifications.js';

export function renderStepDate({ draftStore, onBack, onNext }) {
  const minDate = getMinUnlockDateString();
  const draft = draftStore.get();
  if (!draft.unlockDate) {
    draftStore.patch({ unlockDate: addMonthsDateString(12) });
  }
  const currentDraft = draftStore.get();

  const errorBox = el('div', { className: 'callout callout-danger', role: 'alert', hidden: true });
  const selectedPill = el('span', { className: 'pill pill-mustard' });

  const dateInput = el('input', {
    type: 'date',
    id: 'unlock-date',
    className: 'input',
    min: minDate,
    value: currentDraft.unlockDate,
    onChange: (e) => {
      draftStore.patch({ unlockDate: e.target.value });
      errorBox.hidden = true;
      syncDateUi();
    },
  });

  const presets = [
    { months: 1, key: 'date.plus1Month' },
    { months: 6, key: 'date.plus6Months' },
    { months: 12, key: 'date.plus1Year' },
    { months: 60, key: 'date.plus5Years' },
  ];

  const chipBtns = presets.map((preset) => {
    const targetDate = addMonthsDateString(preset.months);
    return el(
      'button',
      {
        type: 'button',
        className: 'chip',
        dataset: { date: targetDate },
        'aria-pressed': String(currentDraft.unlockDate === targetDate),
        onClick: () => {
          draftStore.patch({ unlockDate: targetDate });
          dateInput.value = targetDate;
          errorBox.hidden = true;
          syncDateUi();
        },
      },
      t(preset.key),
    );
  });

  function syncDateUi() {
    const val = draftStore.get().unlockDate;
    for (const btn of chipBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.date === val));
    }
    const check = validateUnlockDateString(val);
    if (check.valid) {
      selectedPill.hidden = false;
      selectedPill.textContent = t('date.selectedSummary', { date: formatDate(val) });
    } else {
      selectedPill.hidden = true;
    }
  }
  syncDateUi();

  // Browser notification toggle
  const browserStatus = el('p', { className: 'field-hint', role: 'status', 'aria-live': 'polite' });
  const permNow = getNotificationPermission();
  const browserCheckbox = el('input', {
    type: 'checkbox',
    id: 'browser-reminder-check',
    checked: Boolean(currentDraft.enableBrowserReminder && permNow === 'granted'),
    disabled: permNow === 'unsupported' || permNow === 'denied',
    onChange: async (e) => {
      if (e.target.checked) {
        const perm = await requestNotificationPermission();
        if (perm === 'granted') {
          draftStore.patch({ enableBrowserReminder: true });
          browserStatus.textContent = t('date.browserGranted');
        } else {
          e.target.checked = false;
          e.target.disabled = true;
          draftStore.patch({ enableBrowserReminder: false });
          browserStatus.textContent = t('date.browserDenied');
        }
      } else {
        draftStore.patch({ enableBrowserReminder: false });
        browserStatus.textContent = '';
      }
    },
  });

  if (!isNotificationSupported()) {
    browserStatus.textContent = t('date.browserUnsupported');
  } else if (permNow === 'denied') {
    browserStatus.textContent = t('date.browserDenied');
  } else if (permNow === 'granted' && currentDraft.enableBrowserReminder) {
    browserStatus.textContent = t('date.browserGranted');
  }

  // Optional email input
  const emailInput = el('input', {
    type: 'email',
    id: 'reminder-email',
    className: 'input',
    value: currentDraft.reminderEmail,
    placeholder: t('date.emailPlaceholder'),
    autocomplete: 'email',
    onInput: (e) => {
      draftStore.patch({ reminderEmail: e.target.value });
      if (!errorBox.hidden) errorBox.hidden = true;
    },
  });

  function handleNext() {
    const val = draftStore.get().unlockDate;
    const check = validateUnlockDateString(val);
    if (!check.valid) {
      errorBox.textContent = check.reason === 'PAST_OR_TODAY' ? t('date.errorPast') : t('date.errorInvalid');
      errorBox.hidden = false;
      dateInput.focus();
      return;
    }

    const email = draftStore.get().reminderEmail.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errorBox.textContent = t('date.errorEmail');
      errorBox.hidden = false;
      emailInput.focus();
      return;
    }
    draftStore.patch({ reminderEmail: email });
    onNext();
  }

  return el(
    'div',
    { className: 'stack' },
    el(
      'div',
      { className: 'stack-sm' },
      el('span', { className: 'eyebrow' }, t('steps.stepOf', { current: 3, total: 4 })),
      el('h1', { className: 'section-title' }, t('date.title')),
      el('p', { className: 'subtitle' }, t('date.subtitle')),
    ),
    el(
      'div',
      { className: 'field' },
      el('label', { className: 'field-label', for: 'unlock-date' }, t('date.inputLabel')),
      dateInput,
      el('p', { className: 'field-hint' }, t('date.minDateNote', { date: formatDate(minDate) })),
    ),
    el(
      'div',
      { className: 'field' },
      el('span', { className: 'field-label' }, t('date.quickLabel')),
      el('div', { className: 'chip-row' }, chipBtns),
    ),
    el('div', {}, selectedPill),
    el('hr', { className: 'divider' }),
    el(
      'div',
      { className: 'stack-sm' },
      el('h2', { className: 'field-label', style: 'display: flex; align-items: center; gap: 6px;' }, createIcon('bell'), t('date.reminderHeading')),
      el(
        'label',
        { className: 'checkbox-row', for: 'browser-reminder-check' },
        browserCheckbox,
        el('span', {}, t('date.browserReminderLabel')),
      ),
      browserStatus,
      el(
        'div',
        { className: 'field', style: 'margin-top: 6px;' },
        el('label', { className: 'field-label', for: 'reminder-email' }, t('date.emailLabel')),
        emailInput,
        el('p', { className: 'field-hint' }, t('date.emailHint')),
      ),
    ),
    errorBox,
    el(
      'div',
      { className: 'wizard-nav' },
      el('button', { type: 'button', className: 'btn btn-secondary', onClick: onBack }, t('steps.back')),
      el('button', { type: 'button', className: 'btn btn-primary', onClick: handleNext }, t('steps.next')),
    ),
  );
}
