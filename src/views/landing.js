import { el, createEnvelopeVisual, createIcon } from './dom.js';
import { t } from '../i18n/index.js';

export function renderLanding({ onStart }) {
  return el(
    'section',
    { className: 'stack-lg fade-in' },
    el(
      'div',
      { className: 'paper-sheet stack center-items' },
      el('span', { className: 'eyebrow' }, t('landing.eyebrow')),
      createEnvelopeVisual({ opening: false }),
      el('h1', { className: 'hero-title' }, t('landing.headline')),
      el('p', { className: 'subtitle', style: 'max-width: 50ch;' }, t('landing.subhead')),
      el(
        'div',
        { className: 'btn-row', style: 'justify-content: center; margin-top: 6px;' },
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn-primary',
            onClick: onStart,
          },
          t('landing.ctaStart'),
        ),
      ),
      el(
        'span',
        { className: 'pill', style: 'margin-top: 4px;' },
        createIcon('lock'),
        t('landing.privacyPill'),
      ),
    ),
    el(
      'div',
      { className: 'stack-sm' },
      el('h2', { className: 'section-title center-text', style: 'font-size: 1.25rem;' }, t('landing.howTitle')),
      el(
        'div',
        { className: 'how-grid' },
        el(
          'article',
          { className: 'how-card' },
          el('span', { className: 'how-num', 'aria-hidden': 'true' }, '1'),
          el('h3', {}, t('landing.how1Title')),
          el('p', {}, t('landing.how1Body')),
        ),
        el(
          'article',
          { className: 'how-card' },
          el('span', { className: 'how-num', 'aria-hidden': 'true' }, '2'),
          el('h3', {}, t('landing.how2Title')),
          el('p', {}, t('landing.how2Body')),
        ),
        el(
          'article',
          { className: 'how-card' },
          el('span', { className: 'how-num', 'aria-hidden': 'true' }, '3'),
          el('h3', {}, t('landing.how3Title')),
          el('p', {}, t('landing.how3Body')),
        ),
      ),
    ),
  );
}
