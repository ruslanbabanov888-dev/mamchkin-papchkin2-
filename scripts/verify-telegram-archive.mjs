import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { transform } from 'esbuild';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const edgeSource = await read('../supabase/functions/telegram-bot/index.ts');
const html = await read('../index.html');
const prepare = await read('./prepare-web.mjs');
const serviceWorker = await read('../sw.js');
const privacy = await read('../privacy.html');
const packageJson = JSON.parse(await read('../package.json'));

assert.ok(!html.includes('telegram-archive.js'), 'App must not load the old archive client');
assert.ok(!prepare.includes('telegram-archive.js'), 'Android web build must not package the old archive client');
assert.ok(!serviceWorker.includes('telegram-archive.js'), 'Service worker must not cache the old archive client');
assert.ok(!privacy.includes('Сохранить в Telegram') && !privacy.includes('резервная копия в Telegram'), 'Privacy policy must not describe the removed archive');
assert.ok(packageJson.scripts.verify.includes('verify-telegram-bot.mjs'), 'Full verification must run Telegram bot tests');
assert.ok(!packageJson.scripts.verify.includes('verify-telegram-archive.mjs'), 'Full verification must not run obsolete archive tests');
assert.ok(!edgeSource.includes('sendDocument') && !edgeSource.includes('saveFamilyBook'), 'Bot backend must not contain a family-book upload path');
assert.ok(edgeSource.includes('archive_backup: false') && edgeSource.includes('personal_media_upload: false'), 'Health endpoint must explicitly report archive and personal media uploads disabled');

const requests = [];
let handler;
const sandbox = {
  Deno: {
    env: { get: key => key === 'TELEGRAM_BOT_TOKEN' ? '123456:TEST_TOKEN' : key === 'TELEGRAM_WEBHOOK_SECRET' ? 'test-webhook-secret' : '' },
    serve: fn => { handler = fn; }
  },
  TextEncoder, Request, Response, URLSearchParams, JSON, String, Number, Math, Array, Error,
  console: { log() {}, error() {} },
  fetch: async (url, options) => {
    requests.push({ url, options });
    return new Response(JSON.stringify({ ok: true, result: true }), { status: 200 });
  }
};
const transpiled = await transform(edgeSource.replace(/^import .*;\\s*/m, ''), { loader: 'ts', target: 'es2022' });
await runInNewContext('(async () => { ' + transpiled.code + ' })()', sandbox);
assert.equal(typeof handler, 'function', 'Edge Function request handler must be registered');

const health = await handler(new Request('https://project.supabase.co/functions/v1/telegram-bot'));
const healthData = await health.json();
assert.equal(healthData.archive_backup, false);
assert.equal(healthData.personal_media_upload, false);

const archiveForm = new FormData();
archiveForm.set('action', 'save_family_book');
archiveForm.set('document', new Blob(['private family book'], { type: 'text/html' }), 'Family.html');
const deniedUpload = await handler(new Request('https://project.supabase.co/functions/v1/telegram-bot', {
  method: 'POST', headers: { 'content-type': 'multipart/form-data; boundary=unused' }, body: archiveForm
}));
assert.equal(deniedUpload.status, 410, 'Legacy multipart archive uploads must be rejected');
assert.equal((await deniedUpload.json()).error, 'archive_disabled');
assert.equal(requests.some(item => item.url.endsWith('/sendDocument')), false, 'Bot must never forward family books or media');

const webhook = async command => handler(new Request('https://project.supabase.co/functions/v1/telegram-bot', {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': 'test-webhook-secret' },
  body: JSON.stringify({ message: { chat: { id: 987654321 }, text: command } })
}));
for (const command of ['/start', '/help', '/about', '/language', '/privacy']) {
  const response = await webhook(command);
  assert.equal(response.status, 200, command + ' must be handled');
}
const sentMessages = requests.filter(item => item.url.endsWith('/sendMessage')).map(item => JSON.parse(item.options.body));
assert.equal(sentMessages.length, 5);
assert.ok(sentMessages[0].reply_markup.inline_keyboard[0][0].web_app.url.includes('mamchkin-papchkin2-'), '/start must keep the Mini App launch button');
assert.ok(!sentMessages.some(item => /Сохранить в Telegram|резервн.{0,20}копи/i.test(item.text)), 'Bot replies must not advertise cloud archives');

console.log('Telegram bot verification passed: bot commands and Mini App launch preserved; family-book uploads rejected.');
