import './styles/tokens.css';
import './styles/base.css';
import './styles/paper.css';
import './styles/components.css';
import './styles/animations.css';

import { el } from './views/dom.js';
import { renderHeader } from './views/header.js';
import { renderLanding } from './views/landing.js';
import { renderComposer } from './views/composer/index.js';
import { renderSealed } from './views/sealed.js';
import { renderLocked } from './views/locked.js';
import { renderReveal } from './views/reveal.js';
import { createDraftStore } from './state/draftStore.js';
import { fetchLetterStatus } from './core/apiClient.js';
import { checkDueBrowserReminders } from './core/notifications.js';
import { applyDocumentMeta, onLanguageChange, t, formatDate } from './i18n/index.js';

const THEME_KEY = 'dear_future_theme';
const root = document.getElementById('app');
const draftStore = createDraftStore();

let theme = loadInitialTheme();
let activeView = { name: 'landing', data: null };
let currentViewNode = null;

function loadInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(next) {
  theme = next;
  document.documentElement.dataset.theme = next;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', next === 'dark' ? '#2B2018' : '#F6EFE2');
  }
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // ignore
  }
}

function toggleTheme() {
  applyTheme(theme === 'dark' ? 'light' : 'dark');
  renderApp();
}

function cleanupCurrentView() {
  if (currentViewNode && typeof currentViewNode.cleanup === 'function') {
    currentViewNode.cleanup();
  }
  currentViewNode = null;
}

function navigateToHome() {
  window.history.replaceState({}, '', '/');
  activeView = { name: 'landing', data: null };
  renderApp();
}

function navigateToComposer() {
  window.history.replaceState({}, '', '/');
  activeView = { name: 'composer', data: null };
  renderApp();
}

async function openLetterRoute(letterId) {
  activeView = { name: 'loading', data: { id: letterId } };
  renderApp();

  try {
    const meta = await fetchLetterStatus(letterId);
    const serverNowMs = Date.parse(meta.serverNow) || Date.now();
    const serverClockOffsetMs = serverNowMs - Date.now();

    checkDueBrowserReminders(serverNowMs, (unlockAt) => ({
      title: t('notifications.unlockTitle'),
      body: t('notifications.unlockBody', { date: formatDate(unlockAt) }),
    }));

    if (meta.isUnlocked) {
      activeView = { name: 'reveal', data: { meta } };
    } else {
      activeView = { name: 'locked', data: { meta, serverClockOffsetMs } };
    }
  } catch (err) {
    activeView = {
      name: err.status === 404 ? 'notFound' : 'error',
      data: { id: letterId },
    };
  }
  renderApp();
}

function buildMainContent() {
  switch (activeView.name) {
    case 'landing':
      return renderLanding({ onStart: navigateToComposer });

    case 'composer':
      return renderComposer({
        draftStore,
        onCancel: navigateToHome,
        onSealed: (result) => {
          window.history.replaceState(
            {},
            '',
            `/?letter=${encodeURIComponent(result.id)}&open=${encodeURIComponent(result.openDate)}`,
          );
          activeView = { name: 'sealed', data: { result } };
          renderApp();
        },
      });

    case 'sealed':
      return renderSealed({
        result: activeView.data.result,
        onViewLocked: (id, openDate) => {
          window.history.replaceState(
            {},
            '',
            `/?letter=${encodeURIComponent(id)}&open=${encodeURIComponent(openDate)}`,
          );
          openLetterRoute(id);
        },
        onWriteAnother: () => {
          draftStore.reset();
          navigateToComposer();
        },
      });

    case 'loading':
      return el(
        'section',
        { className: 'paper-sheet center-items stack', role: 'status', 'aria-live': 'polite' },
        el('p', { className: 'subtitle' }, t('locked.loading')),
      );

    case 'locked':
      return renderLocked({
        meta: activeView.data.meta,
        serverClockOffsetMs: activeView.data.serverClockOffsetMs,
        onUnlocked: () => openLetterRoute(activeView.data.meta.id),
        onWriteNew: () => {
          draftStore.reset();
          navigateToComposer();
        },
      });

    case 'reveal':
      return renderReveal({
        meta: activeView.data.meta,
        onWriteAnother: () => {
          draftStore.reset();
          navigateToComposer();
        },
      });

    case 'notFound':
      return el(
        'section',
        { className: 'paper-sheet center-items stack fade-in' },
        el('h1', { className: 'section-title' }, t('locked.notFoundTitle')),
        el('p', { className: 'subtitle' }, t('locked.notFoundBody')),
        el('button', { type: 'button', className: 'btn btn-primary', onClick: navigateToHome }, t('locked.writeNewButton')),
      );

    case 'error':
    default:
      return el(
        'section',
        { className: 'paper-sheet center-items stack fade-in' },
        el('h1', { className: 'section-title' }, t('locked.errorTitle')),
        el('p', { className: 'subtitle' }, t('locked.errorBody')),
        el(
          'div',
          { className: 'btn-row', style: 'justify-content: center;' },
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-primary',
              onClick: () => openLetterRoute(activeView.data?.id),
            },
            t('locked.retry'),
          ),
          el('button', { type: 'button', className: 'btn btn-secondary', onClick: navigateToHome }, t('app.homeAria')),
        ),
      );
  }
}

function renderApp() {
  cleanupCurrentView();
  applyDocumentMeta();

  const mainNode = buildMainContent();
  currentViewNode = mainNode;

  const shell = el(
    'div',
    { className: 'app-shell' },
    el('a', { className: 'skip-link', href: '#main-content' }, t('app.skipToContent')),
    renderHeader({
      theme,
      onToggleTheme: toggleTheme,
      onGoHome: navigateToHome,
    }),
    el('main', { className: 'main-container', id: 'main-content', tabIndex: -1 }, mainNode),
    el('footer', { className: 'site-footer' }, t('app.footer')),
  );

  root.replaceChildren(shell);
}

// Re-render smoothly on manual language toggle (preserving draftStore & view state!)
onLanguageChange(() => renderApp());

applyTheme(theme);
applyDocumentMeta();

const params = new URLSearchParams(window.location.search);
const letterIdParam = params.get('letter');

if (letterIdParam) {
  openLetterRoute(letterIdParam);
} else {
  checkDueBrowserReminders(Date.now(), (unlockAt) => ({
    title: t('notifications.unlockTitle'),
    body: t('notifications.unlockBody', { date: formatDate(unlockAt) }),
  }));
  renderApp();
}
