import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { Blob, File } from 'node:buffer';
import { webcrypto } from 'node:crypto';
import { transform } from 'esbuild';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const clientSource = await read('../telegram-archive.js');
const edgeSource = await read('../supabase/functions/telegram-bot/index.ts');
const html = await read('../index.html');
const prepare = await read('./prepare-web.mjs');
const serviceWorker = await read('../sw.js');
const privacy = await read('../privacy.html');
const packageJson = JSON.parse(await read('../package.json'));

assert.ok(html.includes('telegram-archive.js'), 'Telegram archive client must load before app UI');
assert.ok(!html.includes('MPTelegramArchive.save') && !html.includes('MPTelegramArchive.openArchive'), 'Book viewer must expose download only while Telegram sharing/archive is paused');
assert.ok(prepare.includes("'telegram-archive.js'"), 'Android web build must package the Telegram archive client');
assert.ok(serviceWorker.includes("'telegram-archive.js'"), 'Service worker must cache the Telegram archive client');
assert.ok(privacy.includes('Telegram Mini Apps') && !privacy.includes('VK Mini Apps'), 'Privacy policy must describe the current Telegram platform');
assert.ok(privacy.includes('Необязательная резервная копия в Telegram') && privacy.includes('Только после') && privacy.includes('не сохраняется в Supabase Storage'), 'Privacy policy must describe opt-in Telegram backup and transient Supabase relay');
assert.ok(packageJson.scripts.verify.includes('verify-telegram-archive.mjs'), 'Full verification must run Telegram archive tests');
assert.ok(edgeSource.includes('verifyTelegramInitData') && edgeSource.includes('sendDocument'), 'Backend must authenticate Telegram initData and send the document');
assert.ok(edgeSource.includes('MAX_ARCHIVE_BYTES = 10 * 1024 * 1024') && edgeSource.includes('origin_not_allowed'), 'Backend must enforce the 10 MiB cap and strict origin check');
assert.ok(edgeSource.includes('.join("\\n")'), 'Telegram initData signature must use newline-separated check string');

const requests = [];
const app = {
  platform: 'android',
  initData: 'signed-telegram-init-data',
  showConfirm: (_message, callback) => callback(true),
  openTelegramLink: url => requests.push({ opened: url })
};
const clientSandbox = {
  window: { Telegram: { WebApp: app }, MPI18n: { getLanguage: () => 'en' } },
  Blob, FormData, Promise, Error, String,
  fetch: async (url, options) => {
    requests.push({ url, options });
    return { ok: true, status: 200, json: async () => ({ ok: true, message_id: 17 }) };
  }
};
runInNewContext(clientSource, clientSandbox);
const archive = clientSandbox.window.MPTelegramArchive;
assert.equal(archive.isAvailable(), true);
const saved = await archive.save(new Blob(['<html>family</html>'], { type: 'text/html;charset=utf-8' }), 'Family.html');
assert.equal(saved.message_id, 17);
const upload = requests.find(item => item.options);
assert.equal(upload.url, 'https://hfjfjmkvqdqmdkcdeoxj.supabase.co/functions/v1/telegram-bot');
assert.equal(upload.options.method, 'POST');
assert.equal(upload.options.body.get('action'), 'save_family_book');
assert.equal(upload.options.body.get('init_data'), 'signed-telegram-init-data');
assert.equal(upload.options.body.get('language'), 'en');
assert.equal(upload.options.body.get('document').name, 'Family.html');
assert.equal(archive.openArchive(), true);
assert.equal(requests.find(item => item.opened)?.opened, 'https://t.me/mamchkin_papchkin_bot');

const tooLarge = new Blob([new Uint8Array(10 * 1024 * 1024 + 1)], { type: 'text/html' });
await assert.rejects(() => archive.save(tooLarge, 'Too-large.html'), /file_too_large/);

let cancelFetchCalls = 0;
const cancelSandbox = {
  window: { Telegram: { WebApp: { platform: 'android', initData: 'valid-shape', showConfirm: (_m, cb) => cb(false) } } },
  Blob, FormData, Promise, Error, String,
  fetch: async () => { cancelFetchCalls++; throw new Error('must not upload after cancel'); }
};
runInNewContext(clientSource, cancelSandbox);
const cancelled = await cancelSandbox.window.MPTelegramArchive.save(new Blob(['book'], { type: 'text/html' }), 'Cancelled.html');
assert.equal(cancelled.cancelled, true);
assert.equal(cancelFetchCalls, 0, 'Declining the consent prompt must prevent upload');

const botToken = '123456:TEST_TOKEN';
const now = Math.floor(Date.now() / 1000);
const rawParams = new URLSearchParams();
rawParams.set('auth_date', String(now));
rawParams.set('user', JSON.stringify({ id: 987654321, first_name: 'Test' }));
const dataCheck = [...rawParams.entries()].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([k, v]) => k + '=' + v).join('\n');
const encoder = new TextEncoder();
const key1 = await webcrypto.subtle.importKey('raw', encoder.encode('WebAppData'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
const secret = await webcrypto.subtle.sign('HMAC', key1, encoder.encode(botToken));
const key2 = await webcrypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
const signature = await webcrypto.subtle.sign('HMAC', key2, encoder.encode(dataCheck));
rawParams.set('hash', Array.from(new Uint8Array(signature), b => b.toString(16).padStart(2, '0')).join(''));
const validInitData = rawParams.toString();

let handler;
let sentDocument = null;
const serverSandbox = {
  Deno: {
    env: { get: key => key === 'TELEGRAM_BOT_TOKEN' ? botToken : key === 'TELEGRAM_WEBHOOK_SECRET' ? 'test-webhook-secret' : '' },
    serve: fn => { handler = fn; }
  },
  crypto: webcrypto, TextEncoder, URLSearchParams, FormData, File, Blob, Request, Response,
  Date, JSON, String, Number, Math, Array, Error,
  console: { log() {}, error() {} },
  fetch: async (url, options) => {
    if (url.endsWith('/setMyCommands')) return new Response(JSON.stringify({ ok: true, result: true }), { status: 200 });
    if (url.endsWith('/sendDocument')) {
      sentDocument = options.body;
      return new Response(JSON.stringify({ ok: true, result: { message_id: 44 } }), { status: 200 });
    }
    throw new Error('Unexpected backend fetch: ' + url);
  }
};
const transpiled = await transform(edgeSource.replace(/^import .*;\s*/m, ''), { loader: 'ts', target: 'es2022' });
await runInNewContext('(async () => { ' + transpiled.code + ' })()', serverSandbox);
assert.equal(typeof handler, 'function', 'Edge Function request handler must be registered');

const form = new FormData();
form.set('action', 'save_family_book');
form.set('init_data', validInitData);
form.set('language', 'en');
form.set('document', new File(['<html>backup</html>'], 'Family.html', { type: 'text/html' }));
const response = await handler(new Request('https://project.supabase.co/functions/v1/telegram-bot', {
  method: 'POST', headers: { origin: 'https://ruslanbabanov888-dev.github.io' }, body: form
}));
assert.equal(response.status, 200);
assert.equal(response.headers.get('access-control-allow-origin'), 'https://ruslanbabanov888-dev.github.io');
const payload = await response.json();
assert.equal(payload.ok, true);
assert.equal(payload.message_id, 44);
assert.equal(sentDocument.get('chat_id'), '987654321');
assert.equal(sentDocument.get('document').name, 'Family.html');

const largeForm = new FormData();
largeForm.set('action', 'save_family_book');
largeForm.set('init_data', validInitData);
largeForm.set('document', new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'Large.html', { type: 'text/html' }));
const largeResponse = await handler(new Request('https://project.supabase.co/functions/v1/telegram-bot', {
  method: 'POST', headers: { origin: 'https://ruslanbabanov888-dev.github.io' }, body: largeForm
}));
assert.equal(largeResponse.status, 413, 'Backend must reject oversized multipart bodies before parsing the file');

const invalidForm = new FormData();
invalidForm.set('action', 'save_family_book');
invalidForm.set('init_data', validInitData.replace(/hash=[^&]+/, 'hash=' + '0'.repeat(64)));
invalidForm.set('document', new File(['<html>backup</html>'], 'Bad.html', { type: 'text/html' }));
const invalidResponse = await handler(new Request('https://project.supabase.co/functions/v1/telegram-bot', {
  method: 'POST', headers: { origin: 'https://ruslanbabanov888-dev.github.io' }, body: invalidForm
}));
assert.equal(invalidResponse.status, 403, 'Invalid Telegram signatures must be rejected');

const wrongOrigin = await handler(new Request('https://project.supabase.co/functions/v1/telegram-bot', {
  method: 'POST', headers: { origin: 'https://example.com' }, body: new FormData()
}));
assert.equal(wrongOrigin.status, 403, 'Unexpected web origins must be rejected');

const preflight = await handler(new Request('https://project.supabase.co/functions/v1/telegram-bot', {
  method: 'OPTIONS', headers: { origin: 'https://ruslanbabanov888-dev.github.io' }
}));
assert.equal(preflight.status, 204);

console.log('Telegram archive verification passed: consent, client upload, HMAC authentication, origin checks, bot document delivery and cancellation.');
