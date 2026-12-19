import { el, createIcon } from '../dom.js';
import { t, formatDate, getLanguage } from '../../i18n/index.js';
import { dateStringToUnlockIso } from '../../core/dateLock.js';
import { formatBytes } from '../../core/imageCompress.js';
import {
  encryptLetterEnvelope,
  assessPasswordStrength,
  generateLetterId,
} from '../../core/crypto.js';
import { createLetterRequest } from '../../core/apiClient.js';
import { saveBrowserReminder } from '../../core/notifications.js';

export function renderStepPreview({ draftStore, onBack, onSealed }) {
  const draft = draftStore.get();
  const errorBox = el('div', { className: 'callout callout-danger', role: 'alert', hidden: true });
  let showPw = false;
  let acknowledged = false;

  const recipientDisplay = draft.recipientName.trim() || t('preview.toSelf');
  let reminderText = t('preview.reminderNone');
  if (draft.enableBrowserReminder && draft.reminderEmail) {
    reminderText = t('preview.reminderBoth', { email: draft.reminderEmail });
  } else if (draft.reminderEmail) {
    reminderText = t('preview.reminderEmail', { email: draft.reminderEmail });
  } else if (draft.enableBrowserReminder) {
    reminderText = t('preview.reminderBrowser');
  }

  const summaryRows = [
    [t('preview.toLabel'), recipientDisplay],
    draft.senderName.trim() ? [t('preview.fromLabel'), draft.senderName.trim()] : null,
    [t('preview.opensOnLabel'), formatDate(draft.unlockDate)],
    [t('preview.reminderLabel'), reminderText],
    draft.attachment
      ? [
          t('steps.photo'),
          t('preview.photoAttached', {
            size: formatBytes(draft.attachment.compressedSize, getLanguage()),
          }),
        ]
      : null,
  ].filter(Boolean);

  const summaryCard = el(
    'div',
    { className: 'summary-list' },
    summaryRows.map(([k, v]) =>
      el(
        'div',
        { className: 'summary-row' },
        el('span', { className: 'summary-key' }, k),
        el('span', { className: 'summary-val' }, v),
      ),
    ),
  );

  // Password inputs + strength meter
  const strengthText = el('span', {});
  const strengthMeter = el(
    'div',
    { className: 'strength-meter is-weak' },
    el(
      'div',
      { className: 'strength-bars', 'aria-hidden': 'true' },
      el('span', { className: 'strength-bar' }),
      el('span', { className: 'strength-bar' }),
      el('span', { className: 'strength-bar' }),
    ),
    strengthText,
  );

  function updateStrength(pw) {
    const level = assessPasswordStrength(pw);
    strengthMeter.className = `strength-meter is-${level}`;
    const labelKey =
      level === 'strong'
        ? 'preview.strengthStrong'
        : level === 'medium'
          ? 'preview.strengthMedium'
          : 'preview.strengthWeak';
    strengthText.textContent = t('preview.strengthLabel', { level: t(labelKey) });
  }
  updateStrength(draft.password);

  const pwInput = el('input', {
    type: 'password',
    id: 'seal-password',
    className: 'input',
    value: draft.password,
    placeholder: t('preview.passwordPlaceholder'),
    autocomplete: 'new-password',
    onInput: (e) => {
      draftStore.patch({ password: e.target.value });
      updateStrength(e.target.value);
      if (!errorBox.hidden) errorBox.hidden = true;
    },
  });

  const pwConfirmInput = el('input', {
    type: 'password',
    id: 'seal-password-confirm',
    className: 'input',
    value: draft.passwordConfirm,
    placeholder: t('preview.passwordConfirmPlaceholder'),
    autocomplete: 'new-password',
    onInput: (e) => {
      draftStore.patch({ passwordConfirm: e.target.value });
      if (!errorBox.hidden) errorBox.hidden = true;
    },
  });

  const toggleBtn = el(
    'button',
    {
      type: 'button',
      className: 'password-toggle',
      onClick: () => {
        showPw = !showPw;
        pwInput.type = showPw ? 'text' : 'password';
        pwConfirmInput.type = showPw ? 'text' : 'password';
        toggleBtn.textContent = showPw ? t('preview.hidePassword') : t('preview.showPassword');
      },
    },
    t('preview.showPassword'),
  );

  const ackCheckbox = el('input', {
    type: 'checkbox',
    id: 'ack-password-loss',
    onChange: (e) => {
      acknowledged = e.target.checked;
      if (!errorBox.hidden) errorBox.hidden = true;
    },
  });

  const sealBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn btn-primary',
      onClick: handleSeal,
    },
    createIcon('lock'),
    t('preview.sealButton'),
  );

  const backBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn btn-secondary',
      onClick: onBack,
    },
    t('steps.back'),
  );

  async function handleSeal() {
    const state = draftStore.get();
    errorBox.hidden = true;

    if (!state.password || state.password.length < 8) {
      errorBox.textContent = t('preview.errorPasswordLength');
      errorBox.hidden = false;
      pwInput.focus();
      return;
    }
    if (state.password !== state.passwordConfirm) {
      errorBox.textContent = t('preview.errorPasswordMismatch');
      errorBox.hidden = false;
      pwConfirmInput.focus();
      return;
    }
    if (!acknowledged) {
      errorBox.textContent = t('preview.errorAcknowledge');
      errorBox.hidden = false;
      ackCheckbox.focus();
      return;
    }

    sealBtn.disabled = true;
    backBtn.disabled = true;
    sealBtn.textContent = t('preview.sealing');

    try {
      const id = generateLetterId();
      const unlockAt = dateStringToUnlockIso(state.unlockDate);
      const envelope = await encryptLetterEnvelope({
        id,
        unlockAt,
        password: state.password,
        letter: {
          mode: state.mode,
          recipientName: state.recipientName.trim(),
          senderName: state.senderName.trim(),
          text: state.text,
          writtenAt: new Date().toISOString(),
        },
        attachment: state.attachment
          ? {
              bytes: state.attachment.bytes,
              mimeType: state.attachment.mimeType,
            }
          : null,
      });

      const response = await createLetterRequest({
        id,
        unlockAt,
        openDate: state.unlockDate,
        lang: getLanguage(),
        hasAttachment: Boolean(state.attachment),
        reminderEmail: state.reminderEmail.trim() || null,
        envelope,
      });

      if (state.enableBrowserReminder) {
        saveBrowserReminder(response.id, response.unlockAt);
      }

      // Immediately clear plaintext draft and password from memory
      draftStore.reset();
      onSealed({
        id: response.id,
        unlockAt: response.unlockAt,
        openDate: state.unlockDate,
      });
    } catch {
      errorBox.textContent = t('preview.errorSave');
      errorBox.hidden = false;
      sealBtn.disabled = false;
      backBtn.disabled = false;
      sealBtn.replaceChildren(createIcon('lock'), t('preview.sealButton'));
    }
  }

  return el(
    'div',
    { className: 'stack' },
    el(
      'div',
      { className: 'stack-sm' },
      el('span', { className: 'eyebrow' }, t('steps.stepOf', { current: 4, total: 4 })),
      el('h1', { className: 'section-title' }, t('preview.title')),
      el('p', { className: 'subtitle' }, t('preview.subtitle')),
    ),
    summaryCard,
    el('div', { className: 'preview-excerpt' }, draft.text),
    draft.attachment
      ? el(
          'div',
          { style: 'display: flex; justify-content: center;' },
          el(
            'figure',
            { className: 'vintage-photo-frame', style: 'margin: 0;' },
            el('img', {
              src: draft.attachment.previewUrl,
              alt: t('photo.previewAlt'),
              style: 'max-height: 180px;',
            }),
          ),
        )
      : null,
    el('hr', { className: 'divider' }),
    el(
      'div',
      { className: 'stack-sm' },
      el('h2', { className: 'section-title', style: 'font-size: 1.15rem;' }, t('preview.passwordSectionTitle')),
      el(
        'div',
        { className: 'callout callout-warning', role: 'note' },
        el('strong', {}, t('preview.passwordWarningTitle')),
        el('p', {}, t('preview.passwordWarningBody')),
      ),
      el(
        'div',
        { className: 'field' },
        el('label', { className: 'field-label', for: 'seal-password' }, t('preview.passwordLabel')),
        el('div', { className: 'password-wrap' }, pwInput, toggleBtn),
        strengthMeter,
      ),
      el(
        'div',
        { className: 'field' },
        el('label', { className: 'field-label', for: 'seal-password-confirm' }, t('preview.passwordConfirmLabel')),
        pwConfirmInput,
      ),
      el('p', { className: 'field-hint' }, t('preview.sharePasswordNote')),
      el(
        'label',
        { className: 'checkbox-row', for: 'ack-password-loss' },
        ackCheckbox,
        el('span', {}, t('preview.acknowledgeLabel')),
      ),
    ),
    errorBox,
    el('div', { className: 'wizard-nav' }, backBtn, sealBtn),
  );
}
