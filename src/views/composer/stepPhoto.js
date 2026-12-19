import { el, createIcon } from '../dom.js';
import { t, getLanguage } from '../../i18n/index.js';
import { compressImage, formatBytes, MAX_RAW_FILE_BYTES } from '../../core/imageCompress.js';

export function renderStepPhoto({ draftStore, onBack, onNext }) {
  const errorBox = el('div', { className: 'callout callout-danger', role: 'alert', hidden: true });
  const statusBox = el('p', { className: 'status-banner', role: 'status', 'aria-live': 'polite' });
  const bodySlot = el('div', {});
  const nextBtn = el('button', { type: 'button', className: 'btn btn-primary', onClick: onNext });

  const fileInput = el('input', {
    type: 'file',
    accept: 'image/jpeg,image/png,image/webp',
    className: 'sr-only',
    id: 'photo-file-input',
    onChange: async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (file) await handleFile(file);
    },
  });

  async function handleFile(file) {
    errorBox.hidden = true;
    statusBox.textContent = t('photo.compressing');
    try {
      const compressed = await compressImage(file);
      const prev = draftStore.get().attachment;
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      draftStore.patch({ attachment: compressed });
      statusBox.textContent = '';
      renderBody();
    } catch (err) {
      statusBox.textContent = '';
      const maxLabel = formatBytes(MAX_RAW_FILE_BYTES, getLanguage());
      if (err.message === 'UNSUPPORTED_IMAGE_TYPE') {
        errorBox.textContent = t('photo.errorType');
      } else if (err.message === 'IMAGE_TOO_LARGE') {
        errorBox.textContent = t('photo.errorTooLarge', { max: maxLabel });
      } else if (err.message === 'IMAGE_COMPRESS_LIMIT') {
        errorBox.textContent = t('photo.errorCompress');
      } else {
        errorBox.textContent = t('photo.errorGeneric');
      }
      errorBox.hidden = false;
    }
  }

  function renderBody() {
    const att = draftStore.get().attachment;
    const maxLabel = formatBytes(MAX_RAW_FILE_BYTES, getLanguage());
    nextBtn.textContent = att ? t('steps.next') : t('steps.skipPhoto');

    if (att) {
      const preview = el(
        'div',
        { className: 'photo-preview-box' },
        el(
          'figure',
          { className: 'vintage-photo-frame', style: 'margin: 0;' },
          el('img', { src: att.previewUrl, alt: t('photo.previewAlt') }),
        ),
        el(
          'p',
          { className: 'field-hint center-text' },
          t('photo.sizeSummary', {
            before: formatBytes(att.originalSize, getLanguage()),
            after: formatBytes(att.compressedSize, getLanguage()),
          }),
        ),
        el(
          'div',
          { className: 'btn-row', style: 'justify-content: center;' },
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-secondary btn-sm',
              onClick: () => fileInput.click(),
            },
            t('photo.replace'),
          ),
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-ghost btn-sm',
              onClick: () => {
                draftStore.clearAttachment();
                renderBody();
              },
            },
            t('photo.remove'),
          ),
        ),
      );
      bodySlot.replaceChildren(preview);
      return;
    }

    const dropzone = el(
      'div',
      {
        className: 'dropzone',
        onDragover: (e) => {
          e.preventDefault();
          dropzone.classList.add('is-dragover');
        },
        onDragleave: () => dropzone.classList.remove('is-dragover'),
        onDrop: async (e) => {
          e.preventDefault();
          dropzone.classList.remove('is-dragover');
          const file = e.dataTransfer?.files?.[0];
          if (file) await handleFile(file);
        },
      },
      createIcon('photo'),
      el('strong', {}, t('photo.dropTitle')),
      el('p', { className: 'field-hint' }, t('photo.dropHint', { max: maxLabel })),
      el(
        'button',
        {
          type: 'button',
          className: 'btn btn-secondary btn-sm',
          onClick: () => fileInput.click(),
        },
        t('photo.chooseButton'),
      ),
    );
    bodySlot.replaceChildren(dropzone);
  }

  renderBody();

  return el(
    'div',
    { className: 'stack' },
    el(
      'div',
      { className: 'stack-sm' },
      el('span', { className: 'eyebrow' }, t('steps.stepOf', { current: 2, total: 4 })),
      el('h1', { className: 'section-title' }, t('photo.title')),
      el('p', { className: 'subtitle' }, t('photo.subtitle')),
    ),
    fileInput,
    bodySlot,
    statusBox,
    errorBox,
    el(
      'div',
      { className: 'wizard-nav' },
      el('button', { type: 'button', className: 'btn btn-secondary', onClick: onBack }, t('steps.back')),
      nextBtn,
    ),
  );
}
