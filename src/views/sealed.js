import { el, createEnvelopeVisual, createIcon } from './dom.js';
import { t, formatDate } from '../i18n/index.js';

export function renderSealed({ result, onViewLocked, onWriteAnother }) {
  const formattedDate = formatDate(result.openDate);
  const shareUrl = `${window.location.origin}/?letter=${encodeURIComponent(result.id)}&open=${encodeURIComponent(result.openDate)}`;

  const copyFeedback = el('span', {
    className: 'status-banner',
    role: 'status',
    'aria-live': 'polite',
  });

  const copyBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn btn-primary btn-sm',
      onClick: async () => {
        try {
          await navigator.clipboard.writeText(shareUrl);
        } catch {
          linkInput.select();
          document.execCommand?.('copy');
        }
        copyFeedback.textContent = t('sealed.copied');
        setTimeout(() => {
          copyFeedback.textContent = '';
        }, 2500);
      },
    },
    createIcon('copy'),
    t('sealed.copyButton'),
  );

  const linkInput = el('input', {
    type: 'text',
    className: 'link-input',
    value: shareUrl,
    readOnly: true,
    'aria-label': t('sealed.linkLabel'),
    onFocus: (e) => e.target.select(),
  });

  const actionRow = el('div', { className: 'btn-row' }, copyBtn);

  if (typeof navigator.share === 'function') {
    actionRow.appendChild(
      el(
        'button',
        {
          type: 'button',
          className: 'btn btn-secondary btn-sm',
          onClick: () => {
            navigator
              .share({
                title: t('app.title'),
                text: t('sealed.shareText', { date: formattedDate }),
                url: shareUrl,
              })
              .catch(() => {});
          },
        },
        createIcon('share'),
        t('sealed.shareButton'),
      ),
    );
  }
  actionRow.appendChild(copyFeedback);

  return el(
    'section',
    { className: 'paper-sheet stack fade-in center-items' },
    el('span', { className: 'pill' }, createIcon('check'), formattedDate),
    createEnvelopeVisual({ opening: false }),
    el('h1', { className: 'section-title' }, t('sealed.title')),
    el('p', { className: 'subtitle' }, t('sealed.subtitle', { date: formattedDate })),
    el(
      'div',
      { className: 'field', style: 'width: 100%; text-align: start;' },
      el('label', { className: 'field-label' }, t('sealed.linkLabel')),
      el('div', { className: 'link-box' }, linkInput, actionRow),
      el('p', { className: 'field-hint' }, t('sealed.linkHint')),
    ),
    el(
      'div',
      { className: 'callout callout-warning', style: 'width: 100%; text-align: start;' },
      el('p', {}, t('sealed.passwordReminder')),
    ),
    el(
      'div',
      { className: 'btn-row', style: 'justify-content: center; margin-top: 4px;' },
      el(
        'button',
        {
          type: 'button',
          className: 'btn btn-secondary',
          onClick: () => onViewLocked(result.id, result.openDate),
        },
        t('sealed.previewLockedButton'),
      ),
      el(
        'button',
        {
          type: 'button',
          className: 'btn btn-ghost',
          onClick: onWriteAnother,
        },
        t('sealed.writeAnotherButton'),
      ),
    ),
  );
}
