import { el, createIcon } from './dom.js';
import { t, getAvailableLocales, getLanguage, setLanguage } from '../i18n/index.js';

export function renderHeader({ theme, onToggleTheme, onGoHome }) {
  const locales = getAvailableLocales();
  const activeLang = getLanguage();

  const langSwitcher = el(
    'div',
    {
      className: 'lang-switcher',
      role: 'group',
      'aria-label': t('app.languageLabel'),
    },
    locales.map((loc) =>
      el(
        'button',
        {
          type: 'button',
          className: 'lang-btn',
          'aria-pressed': String(loc.code === activeLang),
          'aria-label': loc.name,
          onClick: () => setLanguage(loc.code),
        },
        loc.code.toUpperCase(),
      ),
    ),
  );

  const themeBtn = el(
    'button',
    {
      type: 'button',
      className: 'theme-btn',
      'aria-label': theme === 'dark' ? t('app.themeToLight') : t('app.themeToDark'),
      title: theme === 'dark' ? t('app.themeToLight') : t('app.themeToDark'),
      onClick: onToggleTheme,
    },
    createIcon(theme === 'dark' ? 'sun' : 'moon'),
  );

  return el(
    'header',
    { className: 'site-header' },
    el(
      'button',
      {
        type: 'button',
        className: 'brand-btn',
        'aria-label': t('app.homeAria'),
        onClick: onGoHome,
      },
      el('img', {
        src: '/logo-horizontal.png',
        alt: t('app.logoAlt'),
        className: 'brand-logo',
        width: '210',
        height: '42',
      }),
    ),
    el('div', { className: 'header-controls' }, langSwitcher, themeBtn),
  );
}
