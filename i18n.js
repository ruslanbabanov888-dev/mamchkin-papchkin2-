(() => {
  'use strict';

  const STORAGE_KEY = 'mp2_language_v1';
  const DEFAULT_LANGUAGE = 'ru';
  const SUPPORTED_LANGUAGES = Object.freeze(['ru', 'en']);

  const messages = {
    ru: {
      'app.name': 'Мамчкин и Папчкин',
      'language.title': 'Язык приложения',
      'language.ru': 'Русский',
      'language.en': 'Английский',
      'language.note': 'Перевод остальных экранов подключается постепенно.',
      'common.save': 'Сохранить',
      'common.cancel': 'Отмена',
      'common.back': 'Назад'
    },
    en: {
      'app.name': 'Mamchkin & Papchkin',
      'language.title': 'App language',
      'language.ru': 'Russian',
      'language.en': 'English',
      'language.note': 'Translations for the remaining screens are being added gradually.',
      'common.save': 'Save',
      'common.cancel': 'Cancel',
      'common.back': 'Back'
    }
  };

  function normalizeLanguage(value) {
    if (typeof value !== 'string') return null;
    const normalized = value.trim().toLowerCase().split(/[-_]/)[0];
    return SUPPORTED_LANGUAGES.includes(normalized) ? normalized : null;
  }

  function readSavedLanguage() {
    try {
      return normalizeLanguage(window.localStorage.getItem(STORAGE_KEY));
    } catch (_) {
      return null;
    }
  }

  let currentLanguage = readSavedLanguage() || DEFAULT_LANGUAGE;
  try {
    if (window.document && window.document.documentElement) window.document.documentElement.lang = currentLanguage;
  } catch (_) {
    // The runtime can also be used in non-document test environments.
  }

  function interpolate(template, values) {
    if (!values || typeof values !== 'object') return template;
    return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) =>
      Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match
    );
  }

  function translate(key, values) {
    const id = String(key);
    const selected = messages[currentLanguage] || {};
    const fallback = messages[DEFAULT_LANGUAGE] || {};
    const template = Object.prototype.hasOwnProperty.call(selected, id)
      ? selected[id]
      : Object.prototype.hasOwnProperty.call(fallback, id)
        ? fallback[id]
        : id;
    return interpolate(String(template), values);
  }

  function setLanguage(value) {
    const next = normalizeLanguage(value);
    if (!next) return false;

    currentLanguage = next;
    try {
      if (window.document && window.document.documentElement) window.document.documentElement.lang = currentLanguage;
    } catch (_) {
      // The language preference remains valid even if the document is unavailable.
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch (_) {
      // The app remains usable if browser storage is unavailable.
    }

    try {
      if (typeof window.dispatchEvent === 'function' && typeof window.CustomEvent === 'function') {
        window.dispatchEvent(new window.CustomEvent('mp2:languagechange', {
          detail: { language: currentLanguage }
        }));
      }
    } catch (_) {
      // Language state is still updated even if event dispatch is unavailable.
    }
    return true;
  }

  function addMessages(language, additions) {
    const normalized = normalizeLanguage(language);
    if (!normalized || !additions || typeof additions !== 'object' || Array.isArray(additions)) {
      return false;
    }
    Object.assign(messages[normalized], additions);
    return true;
  }

  function hasTranslation(key, language = currentLanguage) {
    const normalized = normalizeLanguage(language);
    return !!normalized && Object.prototype.hasOwnProperty.call(messages[normalized], String(key));
  }

  window.MPI18n = Object.freeze({
    storageKey: STORAGE_KEY,
    defaultLanguage: DEFAULT_LANGUAGE,
    getLanguage: () => currentLanguage,
    getSupportedLanguages: () => [...SUPPORTED_LANGUAGES],
    setLanguage,
    t: translate,
    addMessages,
    hasTranslation
  });
})();
