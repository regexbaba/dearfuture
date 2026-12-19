import { el, createEnvelopeVisual, createIcon, prefersReducedMotion } from './dom.js';
import { t, formatDate } from '../i18n/index.js';
import { fetchEncryptedLetter } from '../core/apiClient.js';
import { decryptLetterEnvelope } from '../core/crypto.js';

export function renderReveal({ meta, onWriteAnother }) {
  const container = el('section', { className: 'stack' });
  const timers = [];
  let cachedEnvelope = null;
  let decryptedPayload = null;
  let photoUrl = null;
  let revealPasswordVisible = false;

  const clearTimers = () => {
    while (timers.length) clearTimeout(timers.pop());
  };

  function showUnlockForm() {
    clearTimers();
    const errorBox = el('div', { className: 'callout callout-danger', role: 'alert', hidden: true });
    const pwInput = el('input', {
      type: revealPasswordVisible ? 'text' : 'password',
      id: 'reveal-password',
      className: 'input',
      placeholder: t('reveal.passwordPlaceholder'),
      autocomplete: 'current-password',
      required: true,
    });
    const toggleBtn = el(
      'button',
      {
        type: 'button',
        className: 'password-toggle',
        onClick: () => {
          revealPasswordVisible = !revealPasswordVisible;
          pwInput.type = revealPasswordVisible ? 'text' : 'password';
          toggleBtn.textContent = revealPasswordVisible ? t('preview.hidePassword') : t('preview.showPassword');
        },
      },
      revealPasswordVisible ? t('preview.hidePassword') : t('preview.showPassword'),
    );
    const submitBtn = el(
      'button',
      { type: 'submit', className: 'btn btn-primary' },
      t('reveal.openButton'),
    );

    const form = el(
      'form',
      {
        className: 'stack',
        style: 'width: 100%; max-width: 400px; text-align: start;',
        onSubmit: async (e) => {
          e.preventDefault();
          const password = pwInput.value;
          errorBox.hidden = true;
          submitBtn.disabled = true;
          submitBtn.textContent = t('reveal.opening');

          try {
            if (!cachedEnvelope) {
              cachedEnvelope = await fetchEncryptedLetter(meta.id);
            }
            const result = await decryptLetterEnvelope({
              id: meta.id,
              unlockAt: cachedEnvelope.unlockAt,
              password,
              envelope: cachedEnvelope.envelope,
            });
            decryptedPayload = result;
            if (result.attachment) {
              if (photoUrl) URL.revokeObjectURL(photoUrl);
              const blob = new Blob([result.attachment.bytes], { type: result.attachment.mimeType });
              photoUrl = URL.createObjectURL(blob);
            }
            // Start 3-2-1 countdown & envelope animation ONLY after password succeeds
            playOpeningSequence();
          } catch (err) {
            if (err.status === 403 && err.details?.error === 'LOCKED') {
              errorBox.textContent = t('reveal.errorStillLocked', {
                date: formatDate(err.details.unlockAt || meta.unlockAt),
              });
            } else if (err.message === 'DECRYPTION_FAILED') {
              errorBox.textContent = t('reveal.errorPassword');
            } else {
              errorBox.textContent = t('reveal.errorNetwork');
            }
            errorBox.hidden = false;
            submitBtn.disabled = false;
            submitBtn.textContent = t('reveal.openButton');
            pwInput.focus();
          }
        },
      },
      el(
        'div',
        { className: 'field' },
        el('label', { className: 'field-label', for: 'reveal-password' }, t('reveal.passwordLabel')),
        el('div', { className: 'password-wrap' }, pwInput, toggleBtn),
      ),
      errorBox,
      submitBtn,
    );

    const card = el(
      'div',
      { className: 'paper-sheet stack fade-in center-items' },
      el('span', { className: 'eyebrow' }, t('reveal.eyebrow')),
      createEnvelopeVisual({ opening: false }),
      el('h1', { className: 'section-title' }, t('reveal.title')),
      el('p', { className: 'subtitle' }, t('reveal.subtitle', { date: formatDate(meta.unlockAt) })),
      meta.hasAttachment
        ? el('span', { className: 'pill' }, createIcon('photo'), t('locked.attachmentBadge'))
        : null,
      form,
    );
    container.replaceChildren(card);
  }

  function playOpeningSequence() {
    clearTimers();
    if (prefersReducedMotion()) {
      showOpenedLetter();
      return;
    }

    const bigNum = el('div', {
      className: 'countdown-big',
      role: 'status',
      'aria-live': 'polite',
      'aria-label': t('reveal.countdownAria'),
    });
    const stage = el(
      'div',
      { className: 'paper-sheet countdown-stage' },
      bigNum,
    );
    container.replaceChildren(stage);

    const showNumber = (n) => {
      // Replace element to restart CSS keyframe cleanly
      const next = el(
        'div',
        {
          className: 'countdown-big',
          role: 'status',
          'aria-live': 'polite',
          'aria-label': t('reveal.countdownAria'),
        },
        String(n),
      );
      stage.replaceChildren(next);
    };

    showNumber(3);
    timers.push(setTimeout(() => showNumber(2), 820));
    timers.push(setTimeout(() => showNumber(1), 1640));
    timers.push(
      setTimeout(() => {
        const envStage = el(
          'div',
          { className: 'paper-sheet countdown-stage', style: 'padding-top: 84px;' },
          createEnvelopeVisual({ opening: true }),
        );
        container.replaceChildren(envStage);
        timers.push(setTimeout(() => showOpenedLetter(), 1450));
      }, 2460),
    );
  }

  function showOpenedLetter() {
    clearTimers();
    const { letter } = decryptedPayload;
    const writtenDate = letter.writtenAt ? formatDate(letter.writtenAt) : '';
    const openedDate = formatDate(meta.unlockAt);

    const card = el(
      'article',
      { className: 'paper-sheet stack revealed-letter-enter' },
      el('span', { className: 'sr-only', role: 'status', 'aria-live': 'polite' }, t('reveal.openedAnnouncement')),
      el(
        'div',
        { className: 'letter-meta-bar' },
        writtenDate ? el('span', {}, t('reveal.writtenOn', { date: writtenDate })) : null,
        el('span', {}, t('reveal.openedOn', { date: openedDate })),
      ),
      letter.recipientName
        ? el('p', { className: 'letter-salutation' }, t('reveal.toLabel', { name: letter.recipientName }))
        : null,
      el('div', { className: 'letter-body-rendered' }, letter.text || ''),
      photoUrl
        ? el(
            'div',
            { style: 'display: flex; justify-content: center; margin: 12px 0;' },
            el(
              'figure',
              { className: 'vintage-photo-frame', style: 'margin: 0;' },
              el('img', { src: photoUrl, alt: t('reveal.photoAlt') }),
            ),
          )
        : null,
      letter.senderName
        ? el('p', { className: 'letter-signoff' }, t('reveal.fromLabel', { name: letter.senderName }))
        : null,
      el('hr', { className: 'divider' }),
      el(
        'div',
        { className: 'btn-row', style: 'justify-content: space-between;' },
        el(
          'button',
          { type: 'button', className: 'btn btn-secondary btn-sm', onClick: playOpeningSequence },
          t('reveal.replay'),
        ),
        el(
          'button',
          { type: 'button', className: 'btn btn-primary btn-sm', onClick: onWriteAnother },
          t('reveal.writeAnother'),
        ),
      ),
    );
    container.replaceChildren(card);
  }

  container.cleanup = () => {
    clearTimers();
    if (photoUrl) {
      URL.revokeObjectURL(photoUrl);
      photoUrl = null;
    }
  };

  showUnlockForm();
  return container;
}
