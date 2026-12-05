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
assert.equal(shareCalls, 0, 'Telegram Mini App must skip the unreliable Web Share API');
assert.equal(result.saved, false, 'A generated blob link must not be reported as a confirmed save');
assert.equal(result.method, 'browser-open');
assert.ok(result.url.startsWith('blob:'), 'The local blob URL must be returned for the visible download link');
assert.ok(!linkClicked && linkAppended, 'Telegram must expose a manual link instead of relying on a synthetic click');
assert.equal(createdLinks[0]?.target, '', 'Telegram fallback link must stay in the current WebView');
assert.equal(events[0]?.type, 'mp-manual-download-ready', 'The UI must receive the manual-download event');
assert.equal(events[0].detail.telegramMiniApp, true);
assert.match(events[0].detail.diagnostics, /telegram-mini-app/);
assert.match(events[0].detail.diagnostics, /manual-tap-required/);
assert.match(events[0].detail.diagnostics, /showSaveFilePicker: пропущен в Telegram Mini App/);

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
