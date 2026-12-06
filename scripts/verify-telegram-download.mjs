import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { Blob, File } from 'node:buffer';

const source = await readFile(new URL('../src/printer.js', import.meta.url), 'utf8');
const code = source.replace(/^import .*;\s*$/gm, '');
const events = [];
let pickerCalls = 0;
let linkClicked = false;
let linkAppended = false;
let shareCalls = 0;
const createdLinks = [];
let clock = 0;
const window = {
  Telegram: { WebApp: { platform: 'android', initData: '' } },
  location: { search: '?tgWebAppVersion=9.0&tgWebAppPlatform=android', hash: '' },
  showSaveFilePicker: async () => { pickerCalls += 1; throw new DOMException('Picker unavailable', 'AbortError'); },
  dispatchEvent: event => events.push(event)
};
const document = {
  createElement: tag => { const node = {
    tag, style: {}, href: '', target: '', rel: '', download: '',
    click() { linkClicked = true; },
    remove() {}
  }; createdLinks.push(node); return node; },
  body: { appendChild() { linkAppended = true; } }
};
class TestCustomEvent {
  constructor(type, init = {}) { this.type = type; this.detail = init.detail; }
}
const sandbox = {
  window, document, navigator: { share: async () => { shareCalls += 1; } }, Capacitor: { isNativePlatform: () => false },
  registerPlugin: () => ({}), Printer: { printHtml: async () => ({}) },
  Filesystem: {}, Directory: {}, Encoding: {}, Share: {},
  Blob, File, TextEncoder, Uint8Array, Uint32Array, atob, btoa,
  decodeURIComponent, Map, String, Number, Error, TypeError, Math, JSON, Promise,
  URL, performance: { now: () => ++clock }, CustomEvent: TestCustomEvent,
  setTimeout: () => 1, console
};
runInNewContext(code, sandbox);
const result = await window.MPPrinter.saveBlob(new Blob(['family book']), 'Книга-заметок.html', 'text/html');
assert.equal(pickerCalls, 0, 'Telegram Mini App must not invoke the unsupported Save File Picker');
assert.equal(shareCalls, 0, 'Telegram Mini App must not call Web Share unless file sharing is explicitly supported');
assert.equal(result.saved, false, 'Telegram WebView must not claim a local file was saved');
assert.equal(result.method, 'telegram-download-unavailable');
assert.equal(result.url, undefined, 'Telegram must not expose an unusable blob URL');
assert.ok(!linkClicked && !linkAppended, 'Telegram must not create a broken manual blob link');
assert.equal(createdLinks.length, 0, 'No fallback link should be created for Telegram');
assert.equal(events[0]?.type, 'mp-download-unavailable', 'The UI must explain the unsupported Telegram path');
assert.equal(events[0].detail.telegramMiniApp, true);
assert.match(events[0].detail.message, /принимает только HTTPS-ссылку/);
assert.match(events[0].detail.message, /не загружаются на сервер/);
assert.doesNotMatch(events[0].detail.message, /обычный браузер Android и повторить экспорт/);
assert.match(events[0].detail.diagnostics, /telegram-download:unavailable/);

const pluginSource = await readFile(new URL('../android/app/src/main/java/ru/mamchkinpapchkin/app/DocumentSaverPlugin.java', import.meta.url), 'utf8');
const activitySource = await readFile(new URL('../android/app/src/main/java/ru/mamchkinpapchkin/app/MainActivity.java', import.meta.url), 'utf8');
assert.match(pluginSource, /Intent\.ACTION_CREATE_DOCUMENT/, 'Android must use the system document-save dialog');
assert.match(pluginSource, /bytesWritten != expectedBytes/, 'Android must verify the complete file was written');
assert.match(activitySource, /registerPlugin\(DocumentSaverPlugin\.class\)/, 'MainActivity must register the native document saver');

const nativeCalls = [];
const nativeSandbox = {
  window: {},
  Capacitor: { isNativePlatform: () => true },
  registerPlugin: () => ({ saveFile: async options => {
    nativeCalls.push(options);
    return { saved: true, uri: 'content://downloads/document/42', bytesWritten: options.expectedBytes };
  }}),
  Filesystem: {
    writeFile: async options => nativeCalls.push({ write: options.path, encoding: options.encoding }),
    appendFile: async options => nativeCalls.push({ append: options.path }),
    getUri: async () => ({ uri: 'file:///data/user/0/app/cache/family-book.html' }),
    deleteFile: async options => nativeCalls.push({ deleted: options.path })
  },
  Directory: { Cache: 'CACHE' },
  Encoding: { BASE64: 'base64' },
  Blob, File, TextEncoder, Uint8Array, Uint32Array, atob, btoa,
  performance: { now: () => ++clock },
  Date, Math, String, Number, Error, TypeError, JSON, Promise,
  URL, setTimeout: () => 1, console
};
runInNewContext(code, nativeSandbox);
const nativeBlob = new Blob(['offline family book'], { type: 'text/html;charset=utf-8' });
const nativeResult = await nativeSandbox.window.MPPrinter.saveBlob(nativeBlob, 'Family-Book.html', 'text/html');
assert.equal(nativeResult.saved, true, 'Native Android save must report success only after Android confirms it');
assert.equal(nativeResult.method, 'android-create-document');
const nativeSave = nativeCalls.find(item => item && item.expectedBytes !== undefined);
assert.equal(nativeSave.fileName, 'Family-Book.html');
assert.equal(nativeSave.mimeType, 'text/html');
assert.equal(nativeSave.expectedBytes, nativeBlob.size);
assert.ok(nativeCalls.some(item => item.deleted), 'Temporary cache file must be deleted after saving');

console.log('Download verification passed: Telegram WebView fallback stays local and does not claim success; Android uses the native save dialog and verifies written bytes.');
