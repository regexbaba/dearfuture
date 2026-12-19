/**
 * Zero-dependency multilingual loader powered by Vite import.meta.glob.
 * Adding a language requires only adding src/i18n/locales/<code>.json.
 */

const STORAGE_KEY = 'dear_future_lang';
const FALLBACK_LANG = 'en';

const localeModules = import.meta.glob('./locales/*.json', { eager: true });

const registry = {};
for (const [path, mod] of Object.entries(localeModules)) {
  const data = mod.default || mod;
  const code = (data._meta?.code || path.match(/\/([^/]+)\.json$/)?.[1] || '').toLowerCase();
  if (code) {
    registry[code] = data;
  }
}

let currentLang = detectInitialLanguage();
const listeners = new Set();

function normalizeTag(tag) {
  if (!tag || typeof tag !== 'string') return '';
  return tag.toLowerCase().split(/[-_]/)[0];
}

function detectInitialLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && registry[saved]) {
      return saved;
    }
  } catch {
    // ignore
  }

  const candidates = Array.isArray(navigator.languages) && navigator.languages.length > 0
    ? navigator.languages
    : [navigator.language];

  for (const tag of candidates) {
    const base = normalizeTag(tag);
    if (base && registry[base]) {
      return base;
    }
  }
  return registry[FALLBACK_LANG] ? FALLBACK_LANG : Object.keys(registry)[0];
}

function resolveKey(dict, key) {
  return key.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), dict);
}

export function getAvailableLocales() {
  return Object.entries(registry)
    .map(([code, data]) => ({
      code,
      name: data._meta?.name || code.toUpperCase(),
      dir: data._meta?.dir || 'ltr',
    }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

export function getLanguage() {
  return currentLang;
}

export function setLanguage(code) {
  const next = code.toLowerCase();
  if (!registry[next] || next === currentLang) return currentLang;
  currentLang = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // ignore
  }
  applyDocumentMeta();
  for (const fn of listeners) {
    fn(currentLang);
  }
  return currentLang;
}

export function onLanguageChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function applyDocumentMeta() {
  const dict = registry[currentLang] || registry[FALLBACK_LANG];
  document.documentElement.lang = currentLang;
  document.documentElement.dir = dict?._meta?.dir || 'ltr';
  document.title = t('app.title');
}

/**
 * Translate a dot-delimited key with optional {placeholder} interpolation.
 */
export function t(key, vars = {}) {
  const primary = resolveKey(registry[currentLang], key);
  const fallback = resolveKey(registry[FALLBACK_LANG], key);
  const template = typeof primary === 'string' ? primary : typeof fallback === 'string' ? fallback : key;
  return template.replace(/\{(\w+)\}/g, (_, token) =>
    Object.prototype.hasOwnProperty.call(vars, token) ? String(vars[token]) : `{${token}}`,
  );
}

/**
 * Format a calendar date (YYYY-MM-DD or ISO-8601) according to active locale.
 */
export function formatDate(value, options = { year: 'numeric', month: 'long', day: 'numeric' }) {
  const date = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? (() => {
        const [y, m, d] = value.split('-').map(Number);
        return new Date(y, m - 1, d);
      })()
    : new Date(value);

  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(currentLang, options).format(date);
}

/**
 * Format an integer count according to active locale.
 */
export function formatNumber(n) {
  return new Intl.NumberFormat(currentLang).format(n);
}
