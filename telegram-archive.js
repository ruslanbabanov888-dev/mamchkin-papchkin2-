(() => {
  'use strict';

  const ENDPOINT = 'https://hfjfjmkvqdqmdkcdeoxj.supabase.co/functions/v1/telegram-bot';
  const BOT_URL = 'https://t.me/mamchkin_papchkin_bot';
  const MAX_BYTES = 10 * 1024 * 1024;

  function webApp() {
    return window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  }

  function isAvailable() {
    const app = webApp();
    return !!(app && typeof app.initData === 'string' && app.initData.length > 0 && app.platform && app.platform !== 'unknown');
  }

  function language() {
    return window.MPI18n && window.MPI18n.getLanguage && window.MPI18n.getLanguage() === 'en' ? 'en' : 'ru';
  }

  function confirmUpload(fileName, size) {
    const app = webApp();
    const en = language() === 'en';
    const mb = (size / (1024 * 1024)).toFixed(2);
    const message = en
      ? 'Send “' + fileName + '” (' + mb + ' MB) to your private chat with the Mamchkin & Papchkin bot? The complete book and all media embedded in it (photos, videos and audio) will be transmitted through Supabase to Telegram and stored in Telegram. Nothing is uploaded automatically. This is a regular Telegram cloud chat with the bot, not a Secret Chat. Continue?'
      : 'Отправить «' + fileName + '» (' + mb + ' МБ) в личный чат с ботом Мамчкин & Папчкин? Полная книга вместе со всеми вложениями (фото, видео и аудио) будет передана через Supabase в Telegram и сохранена в Telegram. Без вашего подтверждения ничего не отправляется. Это обычный облачный чат Telegram с ботом, а не секретный чат. Продолжить?';

    if (app && typeof app.showConfirm === 'function') {
      return new Promise(resolve => app.showConfirm(message, confirmed => resolve(confirmed === true)));
    }
    return Promise.resolve(typeof window.confirm === 'function' && window.confirm(message));
  }

  async function save(blob, fileName) {
    if (!isAvailable()) throw new Error('telegram_unavailable');
    if (!(blob instanceof Blob) || !blob.size) throw new Error('empty_book');
    if (blob.size > MAX_BYTES) throw new Error('file_too_large');

    const name = String(fileName || 'Family-Archive.html').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 100);
    const approved = await confirmUpload(name, blob.size);
    if (!approved) return { cancelled: true };

    const app = webApp();
    const body = new FormData();
    body.append('action', 'save_family_book');
    body.append('init_data', app.initData);
    body.append('language', language());
    body.append('document', blob, name);

    const response = await fetch(ENDPOINT, { method: 'POST', body });
    let result = {};
    try { result = await response.json(); } catch (_) {}
    if (!response.ok || !result.ok) {
      const error = new Error(result.error || 'telegram_upload_failed');
      error.status = response.status;
      throw error;
    }
    return result;
  }

  function openArchive() {
    const app = webApp();
    if (app && typeof app.openTelegramLink === 'function') {
      app.openTelegramLink(BOT_URL);
      return true;
    }
    return false;
  }

  window.MPTelegramArchive = Object.freeze({ isAvailable, save, openArchive, maxBytes: MAX_BYTES });
})();