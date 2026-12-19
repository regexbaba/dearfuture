import { el, createIcon } from '../dom.js';
import { t } from '../../i18n/index.js';
import { renderStepWrite } from './stepWrite.js';
import { renderStepPhoto } from './stepPhoto.js';
import { renderStepDate } from './stepDate.js';
import { renderStepPreview } from './stepPreview.js';

const STEP_KEYS = ['write', 'photo', 'date', 'confirm'];

export function renderComposer({ draftStore, onCancel, onSealed }) {
  const draft = draftStore.get();
  const activeStep = Math.max(0, Math.min(3, draft.step || 0));

  const stepper = el(
    'ol',
    {
      className: 'stepper',
      'aria-label': t('steps.progressAria'),
    },
    STEP_KEYS.map((key, idx) => {
      const cls = ['stepper-item'];
      if (idx === activeStep) cls.push('is-active');
      else if (idx < activeStep) cls.push('is-done');
      return el(
        'li',
        {
          className: cls.join(' '),
          'aria-current': idx === activeStep ? 'step' : null,
        },
        el(
          'span',
          { className: 'stepper-dot', 'aria-hidden': 'true' },
          idx < activeStep ? createIcon('check') : String(idx + 1),
        ),
        el('span', { className: 'stepper-label' }, t(`steps.${key}`)),
      );
    }),
  );

  const rerenderStep = (nextStep) => {
    draftStore.patch({ step: nextStep });
    const updated = renderComposer({ draftStore, onCancel, onSealed });
    wrapper.replaceWith(updated);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  let stepContent;
  if (activeStep === 0) {
    stepContent = renderStepWrite({
      draftStore,
      onBack: onCancel,
      onNext: () => rerenderStep(1),
    });
  } else if (activeStep === 1) {
    stepContent = renderStepPhoto({
      draftStore,
      onBack: () => rerenderStep(0),
      onNext: () => rerenderStep(2),
    });
  } else if (activeStep === 2) {
    stepContent = renderStepDate({
      draftStore,
      onBack: () => rerenderStep(1),
      onNext: () => rerenderStep(3),
    });
  } else {
    stepContent = renderStepPreview({
      draftStore,
      onBack: () => rerenderStep(2),
      onSealed,
    });
  }

  const wrapper = el(
    'section',
    { className: 'fade-in' },
    stepper,
    el('div', { className: 'paper-sheet' }, stepContent),
  );
  return wrapper;
}
