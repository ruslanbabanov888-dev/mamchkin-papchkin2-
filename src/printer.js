import { Printer } from '@capgo/capacitor-printer';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Capacitor, registerPlugin } from '@capacitor/core';

const DocumentSaver = registerPlugin('DocumentSaver');

function safeName(value, fallback = 'Семейная книга.zip') {
  return String(value || fallback).replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 100) || fallback;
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
  if (!(blob instanceof Blob) || !blob.size) throw new TypeError('Ожидался непустой файл для сохранения');
  const name = safeName(fileName);
  if (Capacitor.isNativePlatform()) {
    const cached = await writeBlobToCache(blob, name);
    try {
      const result = await DocumentSaver.saveFile({ fileName: name, mimeType, sourceUri: cached.uri, expectedBytes: blob.size });
      if (!result?.saved || !result.uri || result.bytesWritten !== blob.size) {
        throw new Error('Android не подтвердил полную запись файла');
      }
      return { saved: true, method: 'android-create-document', uri: result.uri, bytesWritten: result.bytesWritten };
    } finally {
      await removeCacheFile(cached.path);
    }
  }

  // Web / Telegram Mini App: keep the file on-device and hand it to Android's
  // native share sheet. No upload or server-side copy is involved.
  const file = new File([blob], name, { type: mimeType });
  if (typeof navigator.share === 'function') {
    try {
      // Some Android WebViews expose share() but report canShare(files) incorrectly.
      // Let the native share implementation make the final capability decision.
      await navigator.share({ title: name, files: [file] });
      return { saved: true, method: 'web-share', name };
    } catch (error) {
      // A user cancellation is final: never unexpectedly open/download the file.
      if (error?.name === 'AbortError') throw error;
      console.warn('Native file sharing is unavailable; trying browser fallback', error);
    }
  }

  // Last resort for browsers without file sharing. Open the generated HTML/blob
  // directly so the user can use the browser's own Save/Download command.
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener';
  link.download = name;
  link.style.display = 'none';
  document.body.appendChild(link);
  try {
    link.click();
    return { saved: false, method: 'browser-open', name };
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000);
  }
}
async function shareBlob(blob, fileName = 'Семейная книга.zip', mimeType = 'application/zip') {
  if (!(blob instanceof Blob) || !blob.size) throw new TypeError('Ожидался непустой файл для отправки');
  const name = safeName(fileName);
  if (Capacitor.isNativePlatform()) {
    const cached = await writeBlobToCache(blob, name);
    try {
      const shared = await Share.share({ title: name, text: mimeType === 'image/png' ? 'VIP-абонемент Мамчкин & Папчкин' : 'Интерактивная семейная книга', files: [cached.uri], dialogTitle: 'Поделиться файлом' });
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
window.MPPrinter = {
  saveBlob,
  shareBlob,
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
