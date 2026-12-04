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
console.log('Telegram web download fallback verification passed: share and picker skipped, same-WebView manual link surfaced, no upload and no false save confirmation.');
