import { el } from '../dom.js';
import { t, formatNumber } from '../../i18n/index.js';

const MAX_LETTER_CHARS = 25000;

export function renderStepWrite({ draftStore, onBack, onNext }) {
  const draft = draftStore.get();
  const errorBox = el('div', { className: 'callout callout-danger', role: 'alert', hidden: true });

  const selfBtn = el(
    'button',
    {
      type: 'button',
      className: 'segmented-btn',
      'aria-pressed': String(draft.mode !== 'other'),
      onClick: () => setMode('self'),
    },
    t('write.modeSelf'),
  );

  const otherBtn = el(
    'button',
    {
      type: 'button',
      className: 'segmented-btn',
      'aria-pressed': String(draft.mode === 'other'),
      onClick: () => setMode('other'),
    },
    t('write.modeOther'),
  );

  const recipientInput = el('input', {
    type: 'text',
    id: 'recipient-name',
    className: 'input',
    maxLength: 80,
    value: draft.recipientName,
    placeholder: t('write.recipientPlaceholder'),
    onInput: (e) => draftStore.patch({ recipientName: e.target.value }),
  });

  const senderInput = el('input', {
    type: 'text',
    id: 'sender-name',
    className: 'input',
    maxLength: 80,
    value: draft.senderName,
    placeholder: t('write.senderPlaceholder'),
    onInput: (e) => draftStore.patch({ senderName: e.target.value }),
  });

  const namesRow = el(
    'div',
    { className: 'input-row' },
    el(
      'div',
      { className: 'field' },
      el('label', { className: 'field-label', for: 'recipient-name' }, t('write.recipientLabel')),
      recipientInput,
    ),
    el(
      'div',
      { className: 'field' },
      el('label', { className: 'field-label', for: 'sender-name' }, t('write.senderLabel')),
      senderInput,
    ),
  );

  function setMode(mode) {
    draftStore.patch({ mode });
    selfBtn.setAttribute('aria-pressed', String(mode === 'self'));
    otherBtn.setAttribute('aria-pressed', String(mode === 'other'));
  }

  const textarea = el('textarea', {
    id: 'letter-text',
    className: 'letter-textarea',
    maxLength: MAX_LETTER_CHARS,
    value: draft.text,
    placeholder: t('write.letterPlaceholder'),
    onInput: (e) => {
      draftStore.patch({ text: e.target.value });
      updateCounts(e.target.value);
      if (!errorBox.hidden) errorBox.hidden = true;
    },
  });

  const wordsEl = el('span', {});
  const charsEl = el('span', {});

  function updateCounts(val) {
    const trimmed = val.trim();
    const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
    wordsEl.textContent = t('write.wordCount', { count: formatNumber(wordCount) });
    charsEl.textContent = t('write.charCount', { count: formatNumber(val.length) });
  }
  updateCounts(draft.text);

  function handleNext() {
    const current = draftStore.get().text.trim();
    if (!current) {
      errorBox.textContent = t('write.emptyError');
      errorBox.hidden = false;
      textarea.focus();
      return;
    }
    if (current.length > MAX_LETTER_CHARS) {
      errorBox.textContent = t('write.tooLongError', { max: formatNumber(MAX_LETTER_CHARS) });
      errorBox.hidden = false;
      textarea.focus();
      return;
    }
    onNext();
  }

  return el(
    'div',
    { className: 'stack' },
    el(
      'div',
      { className: 'stack-sm' },
      el('span', { className: 'eyebrow' }, t('steps.stepOf', { current: 1, total: 4 })),
      el('h1', { className: 'section-title' }, t('write.title')),
      el('p', { className: 'subtitle' }, t('write.subtitle')),
    ),
    el(
      'div',
      { className: 'field' },
      el('span', { className: 'field-label' }, t('write.modeLabel')),
      el('div', { className: 'segmented', role: 'group', 'aria-label': t('write.modeLabel') }, selfBtn, otherBtn),
    ),
    namesRow,
    el(
      'div',
      { className: 'field' },
      el('label', { className: 'field-label', for: 'letter-text' }, t('write.letterLabel')),
      textarea,
      el('div', { className: 'field-meta' }, wordsEl, charsEl),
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
