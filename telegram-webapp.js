(function () {
  'use strict';

  const webApp = window.Telegram && window.Telegram.WebApp;
  const isTelegram = !!(webApp && typeof webApp.ready === 'function');

  if (isTelegram) {
    try {
      webApp.ready();
      webApp.expand();
    } catch (_) {
      // The bridge must never prevent the game from opening.
    }
  }

  // initData is intentionally exposed only for a future backend exchange.
  // The client must never treat initDataUnsafe.user or client flags as proof
  // of identity or purchase entitlement.
  window.MPTelegram = Object.freeze({
    isTelegram,
    platform: isTelegram ? String(webApp.platform || 'unknown') : 'web',
    version: isTelegram ? String(webApp.version || '') : '',
    initData: isTelegram ? String(webApp.initData || '') : '',
    userForDisplay: isTelegram && webApp.initDataUnsafe
      ? webApp.initDataUnsafe.user || null
      : null,
    colorScheme: isTelegram ? String(webApp.colorScheme || 'light') : 'light',
    themeParams: isTelegram ? (webApp.themeParams || {}) : {},
    viewportHeight: isTelegram ? Number(webApp.viewportHeight || 0) : 0,
    isExpanded: isTelegram ? !!webApp.isExpanded : false
  });
})();
