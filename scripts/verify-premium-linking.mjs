import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { webcrypto } from 'node:crypto';
import { transform } from 'esbuild';

const edge = await readFile(new URL('../supabase/functions/telegram-bot/index.ts', import.meta.url), 'utf8');
const migration = await readFile(new URL('../supabase/migrations/20261207090000_premium_account_linking.sql', import.meta.url), 'utf8');
const rpcMigration = await readFile(new URL('../supabase/migrations/20261207120000_premium_linking_rpcs.sql', import.meta.url), 'utf8');
const securePlugin = await readFile(new URL('../android/app/src/main/java/ru/mamchkinpapchkin/app/PremiumSecureStoragePlugin.java', import.meta.url), 'utf8');
const printer = await readFile(new URL('../src/printer.js', import.meta.url), 'utf8');
const accountUi = await readFile(new URL('../premium-account.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

assert.ok(edge.includes('mainMenuKeyboard'), 'Bot /start must render the block-style main menu');
assert.ok(edge.includes('android.html'), 'Bot main menu must link to Android APK instructions');
assert.ok(edge.includes('setChatMenuButton'), 'Telegram chat menu must expose the Mini App launch button');
assert.ok(edge.includes('allowed_updates:["message","edited_message","callback_query","pre_checkout_query"]'), 'Webhook must receive menu callbacks and payment pre-checkout updates');
assert.ok(edge.includes('handleMenuCallback'), 'Inline menu callbacks must be handled');
assert.ok(edge.includes('PREMIUM_ADMIN_TELEGRAM_IDS'));
assert.ok(edge.includes('subscription_period:PREMIUM_PERIOD_SECONDS'));
assert.ok(edge.includes('PREMIUM_STARS_PRICE=99'));
assert.ok(edge.includes('answerPreCheckout'));
assert.ok(edge.includes('recordSuccessfulPayment'));
assert.ok(edge.includes('editUserStarSubscription'));
assert.ok(accountUi.includes("action:'create_invoice'") && accountUi.includes('MPPremiumAccount.subscribe'));
assert.ok(accountUi.includes('cancelSubscription'));
assert.ok(edge.includes('create_telegram_link_code'));
assert.ok(edge.includes('consume_telegram_link_code'));
assert.ok(edge.includes('create_linked_device'));
assert.ok(edge.includes('get_device_entitlement'));
assert.ok(edge.includes('verifyTelegramInitData'));
assert.ok(edge.includes('premium_required'), 'Server-side file export must require Premium');
assert.ok(edge.includes('entitlement.is_premium!==true'), 'Client flags must not bypass export entitlement');
assert.ok(edge.includes('crypto.getRandomValues'));
assert.ok(edge.includes('SHA-256'));
assert.ok(migration.includes('enable row level security'));
assert.ok(migration.includes('revoke all on function public.consume_telegram_link_code'));
assert.ok(rpcMigration.includes('pg_advisory_xact_lock'));
assert.ok(rpcMigration.includes('grant execute on function public.create_telegram_link_code'));
assert.ok(!edge.includes('PREMIUM_ADMIN_TELEGRAM_IDS=987654321'), 'Admin ID must never be committed into source');
assert.ok(securePlugin.includes('AndroidKeyStore') && securePlugin.includes('AES/GCM/NoPadding'));
assert.ok(securePlugin.includes('setToken') && securePlugin.includes('getToken') && securePlugin.includes('clearToken'));
assert.ok(printer.includes("registerPlugin('PremiumSecureStorage')"));
assert.ok(accountUi.includes("action:'claim_link'") && accountUi.includes("action:'premium_status'"));
assert.ok(accountUi.includes('requireAccess') && accountUi.includes('statusState.isPremium'));
assert.ok(accountUi.includes('let linkInFlight=false') && accountUi.includes('if(linkInFlight)return;'), 'Device linking must ignore duplicate submissions');
assert.ok(accountUi.includes('mp-premium-link-button') && accountUi.includes('button.disabled=true'), 'Device linking must disable its button while the one-time code is being claimed');
assert.ok(html.includes('<script src="premium-account.js"></script>') && html.includes('settingsHtml'));

const calls = [];
let handler;
const botToken = '123456:TEST_TOKEN';
const webhookSecret = 'test-webhook-secret';
let issuedHash = '';
let storedDeviceHash = '';
const sandbox = {
  Deno: {
    env: { get: key => ({
      TELEGRAM_BOT_TOKEN: botToken,
      TELEGRAM_WEBHOOK_SECRET: webhookSecret,
      SUPABASE_URL: 'https://project.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'service-role-test',
      PREMIUM_ADMIN_TELEGRAM_IDS: '987654321'
    })[key] ?? '' },
    serve: fn => { handler = fn; }
  },
  TextEncoder, TextDecoder, URL, URLSearchParams, Request, Response, FormData,
  crypto: webcrypto, btoa, atob, Date, Math, JSON, String, Number, Array,
  Error, Uint8Array, Promise,
  console: { log() {}, error() {} },
  fetch: async (url, options = {}) => {
    calls.push({ url: String(url), options });
    const target = String(url);
    if (target.includes('api.telegram.org')) {
      const method = target.split('/').pop();
      if (method === 'sendMessage') return new Response(JSON.stringify({ ok: true, result: { message_id: 9 } }));
      if (method === 'createInvoiceLink') { const invoice=JSON.parse(options.body); calls.push({url:'captured-invoice',options:{body:JSON.stringify(invoice)}}); return new Response(JSON.stringify({ok:true,result:'https://t.me/$TEST_INVOICE'})); }
      return new Response(JSON.stringify({ ok: true, result: true }));
    }
    if (target.includes('/rpc/create_telegram_link_code')) {
      const body = JSON.parse(options.body);
      issuedHash = body.p_code_hash;
      assert.equal(body.p_telegram_user_id, 987654321);
      return new Response('true');
    }
    if (target.includes('/rpc/consume_telegram_link_code')) {
      const body = JSON.parse(options.body);
      assert.equal(body.p_code_hash, issuedHash);
      return new Response('987654321');
    }
    if (target.includes('/rpc/create_linked_device')) {
      const body = JSON.parse(options.body);
      storedDeviceHash = body.p_token_hash;
      assert.equal(body.p_telegram_user_id, 987654321);
      assert.equal(body.p_token_hash.length, 64);
      return new Response(null, { status: 204 });
    }
    if (target.includes('/rpc/record_telegram_stars_payment')) return new Response('true');
    if (target.includes('/rpc/mark_telegram_stars_subscription_cancelled')) return new Response(null,{status:204});
    if (target.includes('/rpc/get_device_entitlement')) {
      return new Response(JSON.stringify([{ telegram_user_id: 987654321, is_premium: false, premium_expires_at: null, is_admin: false }]));
    }
    if (target.includes('/premium_entitlements?')) return new Response('[]');
    throw new Error('Unexpected fetch: ' + target);
  }
};
const compiled = await transform(edge.split('\n').filter(line => !line.startsWith('import ')).join('\n'), { loader: 'ts', target: 'es2022' });
await runInNewContext('(async()=>{' + compiled.code + '})()', sandbox);
assert.equal(typeof handler, 'function');

const webhook = await handler(new Request('https://project.supabase.co/functions/v1/telegram-bot', {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': webhookSecret },
  body: JSON.stringify({ message: { chat: { id: 987654321, type: 'private' }, from: { id: 987654321 }, text: '/link' } })
}));
assert.equal(webhook.status, 200);
assert.equal(issuedHash.length, 64);
const sent = calls.find(c => c.url.endsWith('/sendMessage'));
const reply = JSON.parse(sent.options.body).text;
const code = reply.match(/\b[A-F0-9]{16}\b/)?.[0];
assert.ok(code, 'Bot must return a 16-character one-time code');
assert.notEqual(issuedHash, code, 'Only the code hash may be stored');

const claim = await handler(new Request('https://project.supabase.co/functions/v1/telegram-bot', {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: 'https://localhost' },
  body: JSON.stringify({ action: 'claim_link', code, device_label: 'Android test' })
}));
assert.equal(claim.status, 200);
const linked = await claim.json();
assert.equal(linked.ok, true);
assert.equal(linked.telegram_user_id, 987654321);
assert.equal(typeof linked.device_token, 'string');
assert.equal(storedDeviceHash.length, 64);
assert.notEqual(storedDeviceHash, linked.device_token, 'Only the device-token hash may be stored');

const status = await handler(new Request('https://project.supabase.co/functions/v1/telegram-bot', {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: 'https://localhost', authorization: 'Bearer ' + linked.device_token },
  body: JSON.stringify({ action: 'premium_status' })
}));
assert.equal(status.status, 200);
const entitlement = await status.json();
assert.equal(entitlement.is_premium, true);
assert.equal(entitlement.is_admin, true);
assert.equal(entitlement.premium_expires_at, null);

const spoof = await handler(new Request('https://project.supabase.co/functions/v1/telegram-bot', {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: 'https://localhost' },
  body: JSON.stringify({ action: 'premium_status', telegram_user_id: 987654321, is_admin: true })
}));
assert.equal(spoof.status, 401, 'Client-supplied Telegram IDs/admin flags must not grant Premium');

const premiumMenu = await handler(new Request('https://project.supabase.co/functions/v1/telegram-bot', {method:'POST',headers:{'content-type':'application/json','x-telegram-bot-api-secret-token':webhookSecret},body:JSON.stringify({callback_query:{id:'cb-premium',data:'menu:premium',from:{id:123456789},message:{message_id:12,chat:{id:123456789,type:'private'}}}})}));
assert.equal(premiumMenu.status,200);
const invoiceCall=calls.find(c=>c.url==='captured-invoice');
const invoice=JSON.parse(invoiceCall.options.body);
assert.equal(invoice.currency,'XTR');assert.equal(invoice.prices[0].amount,99);assert.equal(invoice.subscription_period,2592000);
const preCheckout=await handler(new Request('https://project.supabase.co/functions/v1/telegram-bot',{method:'POST',headers:{'content-type':'application/json','x-telegram-bot-api-secret-token':webhookSecret},body:JSON.stringify({pre_checkout_query:{id:'pre-1',from:{id:123456789},currency:'XTR',total_amount:99,invoice_payload:invoice.payload}})}));
assert.equal(preCheckout.status,200);
const preCall=calls.filter(c=>c.url.endsWith('/answerPreCheckoutQuery')).at(-1);
assert.equal(JSON.parse(preCall.options.body).ok,true);
const paymentUpdate=await handler(new Request('https://project.supabase.co/functions/v1/telegram-bot',{method:'POST',headers:{'content-type':'application/json','x-telegram-bot-api-secret-token':webhookSecret},body:JSON.stringify({message:{chat:{id:123456789,type:'private'},from:{id:123456789},successful_payment:{currency:'XTR',total_amount:99,invoice_payload:invoice.payload,is_recurring:true,is_first_recurring:true,subscription_expiration_date:Math.floor(Date.now()/1000)+2592000,telegram_payment_charge_id:'test-charge-1'}}})}));
assert.equal(paymentUpdate.status,200);
assert.equal((await paymentUpdate.json()).payment_recorded,true);
const legacyRenewal=await handler(new Request('https://project.supabase.co/functions/v1/telegram-bot',{method:'POST',headers:{'content-type':'application/json','x-telegram-bot-api-secret-token':webhookSecret},body:JSON.stringify({message:{chat:{id:123456789,type:'private'},from:{id:123456789},successful_payment:{currency:'XTR',total_amount:199,invoice_payload:invoice.payload,is_recurring:true,is_first_recurring:false,subscription_expiration_date:Math.floor(Date.now()/1000)+2592000,telegram_payment_charge_id:'test-charge-legacy'}}})}));
assert.equal(legacyRenewal.status,200,'Legacy 199-Star recurring renewals must remain processable');
const legacyRpcCall=calls.filter(c=>c.url.endsWith('/rpc/record_telegram_stars_payment')).at(-1);
assert.equal(JSON.parse(legacyRpcCall.options.body).p_total_amount,199,'Legacy renewal amount must be recorded accurately');

const blockedOrigin = await handler(new Request('https://project.supabase.co/functions/v1/telegram-bot', {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: 'https://attacker.example' },
  body: JSON.stringify({ action: 'claim_link', code })
}));
assert.equal(blockedOrigin.status, 403);

console.log('Premium linking verification passed: private bot code, hash-only storage, single-use claim flow, device token hash, server-side admin bypass, spoofing and CORS rejection.');
