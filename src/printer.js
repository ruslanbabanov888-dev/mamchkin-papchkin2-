import { Printer } from '@capgo/capacitor-printer';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Capacitor, registerPlugin } from '@capacitor/core';

const DocumentSaver = registerPlugin('DocumentSaver');
const PremiumSecureStorage = registerPlugin('PremiumSecureStorage');

// MP_PRINTER_DIAG_V1 — лёгкий журнал диагностики последнего вызова
// saveBlob/saveHtml. Нужен, чтобы увидеть на самом телефоне (без подключения
// по USB/remote debugging), что именно происходит на каждом шаге: какая
// платформа определена, доступен ли navigator.share, что он вернул/бросил,
// сработал ли резервный вариант. При ошибке или неподтверждённом сохранении
// index.html показывает эту диагностику пользователю в понятном окне.
const DIAG = [];
function logDiag(step, detail) {
  const entry = { t: Math.round(performance.now()), step, detail: detail === undefined ? '' : String(detail) };
  DIAG.push(entry);
  if (DIAG.length > 80) DIAG.shift();
}
function diagText() {
  if (!DIAG.length) return 'Диагностика пуста — действие ещё не выполнялось.';
  const t0 = DIAG[0].t;
  return DIAG.map(e => '+' + (e.t - t0) + 'мс  ' + e.step + (e.detail ? ': ' + e.detail : '')).join('\n');
}
function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise(resolve => { timer = setTimeout(() => resolve({ __mpTimedOut: true, label }), ms); });
  return Promise.race([promise, timeout]).then(result => { clearTimeout(timer); return result; });
}

function safeName(value, fallback = 'Семейная книга.zip') {
  return String(value || fallback).replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 100) || fallback;
}

function isTelegramMiniApp() {
  try {
    const webApp = window.Telegram?.WebApp;
    if (!webApp) return false;
    const platform = String(webApp.platform || '').toLowerCase();
    const launchParams = String(window.location?.search || '') + '&' + String(window.location?.hash || '');
    return (platform && platform !== 'unknown') || /(?:^|[?&#])tgWebApp(?:Platform|Version|Data)=/.test(launchParams);
  } catch (_) {
    return false;
  }
}
async function toBase64(value) {
  const buffer = value instanceof Blob ? await value.arrayBuffer() : value instanceof ArrayBuffer ? value : ArrayBuffer.isView(value) ? value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) : new TextEncoder().encode(String(value ?? '')).buffer;
  const source = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < source.length; i += 0x8000) binary += String.fromCharCode(...source.subarray(i, i + 0x8000));
  return btoa(binary);
}
async function writeBlobToCache(blob, fileName) {
  const path = 'mp-export-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + '-' + safeName(fileName);
  const chunkSize = 512 * 1024;
  try {
    for (let offset = 0; offset < blob.size; offset += chunkSize) {
      const data = await toBase64(blob.slice(offset, Math.min(offset + chunkSize, blob.size)));
      if (offset === 0) {
        await Filesystem.writeFile({ path, data, directory: Directory.Cache, encoding: Encoding.BASE64, recursive: true });
      } else {
        await Filesystem.appendFile({ path, data, directory: Directory.Cache, encoding: Encoding.BASE64 });
      }
    }
    const file = await Filesystem.getUri({ path, directory: Directory.Cache });
    if (!file?.uri) throw new Error('Не удалось подготовить временный файл для Android');
    return { path, uri: file.uri };
  } catch (error) {
    await removeCacheFile(path);
    throw error;
  }
}
async function removeCacheFile(path) {
  try { await Filesystem.deleteFile({ path, directory: Directory.Cache }); } catch (_) {}
}
function completeHtmlDocument(input, name = 'Семейная книга') {
  const parsed = new DOMParser().parseFromString(String(input || ''), 'text/html');
  parsed.documentElement.lang = parsed.documentElement.lang || 'ru';
  if (!parsed.querySelector('meta[charset]')) {
    const charset = parsed.createElement('meta');
    charset.setAttribute('charset', 'utf-8');
    parsed.head.prepend(charset);
  }
  if (!parsed.title) parsed.title = String(name);
  parsed.querySelectorAll('script').forEach(node => node.remove());
  const style = parsed.createElement('style');
  style.textContent = '@page{size:A4;margin:14mm}html,body{height:auto!important;min-height:0!important}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}img,video,figure,article,section{break-inside:avoid}';
  parsed.head.appendChild(style);
  return '<!doctype html>\n' + parsed.documentElement.outerHTML;
}
async function saveBlob(blob, fileName = 'Семейная книга.zip', mimeType = 'application/zip') {
  DIAG.length = 0;
  logDiag('saveBlob:start', `name=${fileName} mime=${mimeType} size=${blob && blob.size}`);
  if (!(blob instanceof Blob) || !blob.size) {
    logDiag('saveBlob:error', 'пустой или некорректный blob');
    throw new TypeError('Ожидался непустой файл для сохранения');
  }
  const name = safeName(fileName);
  const nativePlatform = Capacitor.isNativePlatform();
  const telegramMiniApp = !nativePlatform && isTelegramMiniApp();
  logDiag('platform', nativePlatform ? 'native (Capacitor APK)' : 'web (браузер / WebView, не Capacitor native)');
  if (telegramMiniApp) logDiag('telegram-mini-app', 'обнаружен Telegram WebApp; файл остаётся локальным, без загрузки на сервер');
  if (nativePlatform) {
    const cached = await writeBlobToCache(blob, name);
    logDiag('cache-write', cached.uri);
    try {
      const result = await DocumentSaver.saveFile({ fileName: name, mimeType, sourceUri: cached.uri, expectedBytes: blob.size });
      logDiag('android-create-document', JSON.stringify(result || null));
      if (!result?.saved || !result.uri || result.bytesWritten !== blob.size) {
        throw new Error('Android не подтвердил полную запись файла');
      }
      return { saved: true, method: 'android-create-document', uri: result.uri, bytesWritten: result.bytesWritten };
    } catch (error) {
      logDiag('android-create-document:error', error?.message || error);
      throw error;
    } finally {
      await removeCacheFile(cached.path);
    }
  }

  // Web / Telegram Mini App: keep the file on-device and hand it to Android's
  // native share sheet. No upload or server-side copy is involved.
  const file = new File([blob], name, { type: mimeType });
  logDiag('file-ready', `${file.name}, ${(file.size / 1024).toFixed(0)} КБ`);

  // Telegram's WebView cannot download a blob: URL as a normal file. If it
  // explicitly supports file sharing, offer Android's native chooser so the
  // user can select a local save destination. No file is uploaded by this path.
  const canAttemptFileShare = typeof navigator.share === 'function' &&
    (!telegramMiniApp || (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })));
  if (canAttemptFileShare) {
    try {
      let canShareInfo;
      try { canShareInfo = navigator.canShare ? String(navigator.canShare({ files: [file] })) : 'navigator.canShare отсутствует'; }
      catch (e) { canShareInfo = 'ошибка canShare(): ' + (e?.message || e); }
      logDiag('web-share:canShare', canShareInfo);
      const shareStarted = performance.now();
      const outcome = await withTimeout(
        navigator.share({ title: name, files: [file] }).then(() => ({ ok: true })).catch(error => ({ ok: false, error })),
        12000,
        'navigator.share'
      );
      logDiag('web-share:settled-after', Math.round(performance.now() - shareStarted) + 'мс');
      if (outcome && outcome.__mpTimedOut) {
        logDiag('web-share:timeout', 'navigator.share не ответил за 12 секунд');
      } else if (outcome.ok) {
        logDiag('web-share:success', 'системное меню получило локальный файл; сохранение зависит от выбранного действия');
        return { saved: false, handedOff: true, method: 'web-share', name };
      } else {
        const error = outcome.error;
        logDiag('web-share:rejected', `${error?.name || 'Error'}: ${error?.message || error}`);
        if (error?.name === 'AbortError') throw error;
      }
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      logDiag('web-share:exception', error?.message || error);
    }
  } else {
    logDiag('web-share', telegramMiniApp
      ? 'Telegram WebView не поддерживает передачу локальных файлов через navigator.share'
      : 'navigator.share недоступен в этом окружении');
  }

  if (telegramMiniApp) {
    const diagnostics = diagText();
    const message = 'Telegram WebView не предоставил способ сохранить локальный HTML-файл. Ссылка blob: работает только внутри исходной вкладки и не является ссылкой для внешнего браузера. Файл не отправлялся на сервер. Попробуйте открыть приложение в обычном браузере Android и повторить экспорт.';
    logDiag('telegram-download:unavailable', 'не создаём неработающую blob:-ссылку');
    try {
      window.dispatchEvent(new CustomEvent('mp-download-unavailable', { detail: { name, diagnostics: diagText(), telegramMiniApp: true, message } }));
    } catch (_) {}
    return { saved: false, method: 'telegram-download-unavailable', name, diagnostics: diagText() };
  }

  // Browsers that implement the File System Access API (desktop Chrome/Edge;
  // not available in Android WebViews, including Telegram's) can show a real
  // native "Save As" dialog, which is more reliable than a synthetic link click.
  if (!telegramMiniApp && typeof window.showSaveFilePicker === 'function') {
    try {
      const handle = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: name, accept: { [mimeType]: ['.' + (name.split('.').pop() || 'html')] } }] });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      logDiag('showSaveFilePicker:success', 'файл сохранён через системный диалог «Сохранить как»');
      return { saved: true, method: 'show-save-file-picker', name };
    } catch (error) {
      if (error?.name === 'AbortError') { logDiag('showSaveFilePicker:cancelled', ''); throw error; }
      logDiag('showSaveFilePicker:unavailable', error?.message || error);
    }
  } else if (telegramMiniApp) {
    logDiag('showSaveFilePicker', 'пропущен в Telegram Mini App: используем явную ссылку на локальный файл вместо диалога, который WebView может отменить');
  } else {
    logDiag('showSaveFilePicker', 'недоступен в этом окружении (ожидаемо для Android WebView)');
  }

  // Last resort for browsers/WebViews without working file sharing. Open the
  // generated HTML/blob directly so the user can use the browser's own
  // Save/Download command. We additionally hand the URL back to the caller
  // (and broadcast it) so the page can offer a real, visible, user-tappable
  // link — some WebViews silently ignore a synthetic/hidden click.
  const url = URL.createObjectURL(blob);
  logDiag('fallback-link:created', `${(blob.size / 1024).toFixed(0)} КБ`);
  const link = document.createElement('a');
  link.href = url;
  if (!telegramMiniApp) {
    link.target = '_blank';
    link.rel = 'noopener';
  }
  link.download = name;
  link.style.position = 'fixed';
  link.style.left = '-9999px';
  document.body.appendChild(link);
  if (telegramMiniApp) {
    // A synthetic click in Telegram's Android WebView may be ignored or open
    // an empty secondary view. Keep the visible, user-activated link in the
    // help dialog as the only download action.
    logDiag('fallback-link:manual-tap-required', 'в Telegram ссылка будет нажата пользователем в текущем WebView');
    link.remove();
  } else {
    try {
      link.click();
      logDiag('fallback-link:auto-click', 'выполнен без исключения (это не доказывает, что файл реально сохранён)');
    } catch (error) {
      logDiag('fallback-link:auto-click-error', error?.message || error);
    } finally {
      link.remove();
    }
  }

  const diagnostics = diagText();
  try {
    window.dispatchEvent(new CustomEvent('mp-manual-download-ready', { detail: { url, name, mimeType, diagnostics, telegramMiniApp } }));
  } catch (_) {}
  setTimeout(() => URL.revokeObjectURL(url), 15 * 60 * 1000);
  return { saved: false, method: 'browser-open', name, url, diagnostics };
}
async function shareBlob(blob, fileName = 'Семейная книга.zip', mimeType = 'application/zip') {
  if (!(blob instanceof Blob) || !blob.size) throw new TypeError('Ожидался непустой файл для отправки');
  const name = safeName(fileName);
  if (Capacitor.isNativePlatform()) {
    const cached = await writeBlobToCache(blob, name);
    try {
      const shared = await Share.share({ title: name, text: mimeType === 'image/png' ? 'VIP-абонемент '+(window.MPI18n?.t('app.name')||'Мамчкин & Папчкин') : 'Интерактивная семейная книга', files: [cached.uri], dialogTitle: 'Поделиться файлом' });
      return { shared: true, method: 'android-share', activityType: shared?.activityType || null };
    } finally {
      await removeCacheFile(cached.path);
    }
  }
  const file = new File([blob], name, { type: mimeType });
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ title: name, files: [file] });
    return { shared: true, method: 'web-share' };
  }
  throw new Error('На этом устройстве системная отправка файлов не поддерживается.');
}
window.MPPremiumSecureStorage = {
  setToken: token => PremiumSecureStorage.setToken({ token }),
  getToken: () => PremiumSecureStorage.getToken(),
  clearToken: () => PremiumSecureStorage.clearToken()
};

window.MPPrinter = {
  version: 'MP_PRINTER_V4_DIAG',
  saveBlob,
  shareBlob,
  getDiagnosticsText: diagText,
  async printHtml(html, name = 'Семейная книга') {
    const readyHtml = completeHtmlDocument(html, name);
    if (!readyHtml.includes('<body')) throw new Error('Не удалось подготовить содержимое книги к печати');
    return Printer.printHtml({ html: readyHtml, name });
  },
  async saveHtml(html, fileName = 'Семейная книга.html') {
    const name = safeName(fileName, 'Семейная книга.html');
    const blob = new Blob([completeHtmlDocument(html, name)], { type: 'text/html;charset=utf-8' });
    return saveBlob(blob, name, 'text/html');
  }
};
