import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('../vip-passes.js', import.meta.url), 'utf8');
const fixedNow = new Date(2026, 0, 31, 12).getTime();
let clock = fixedNow;
class FixedDate extends Date { static now() { return clock; } }
function boot(seed = {}) {
  const values = new Map(Object.entries(seed));
  const localStorage = {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value))
  };
  const window = {};
  runInNewContext(source, { window, localStorage, Date: FixedDate, Math, JSON, String, Number, Array, Object, Error });
  return { api: window.MPVipPasses, values };
}
const { api, values } = boot();
assert.equal(api.awardForOutcome({ success: false, eventId: 'failed-round', owner: 'Мамчкин', recipient: 'Папчкин' }), null);
assert.equal(api.list().length, 0, 'A failed challenge must not issue a VIP pass');
const issued = api.awardForOutcome({ success: true, eventId: 'base-round-1', owner: 'Мамчкин', recipient: 'Папчкин', challengeTitle: 'Зеркало', receivedAt: fixedNow });
assert.equal(issued.owner, 'Мамчкин');
assert.equal(issued.recipient, 'Папчкин');
assert.equal(issued.usageLimit, 1);
assert.equal(issued.usedCount, 0);
assert.equal(new Date(issued.expiresAt).getMonth(), 1, 'Calendar-month expiry must roll from January into February');
assert.equal(api.list().length, 1);

// The same completion event must never create a second pass.
const repeated = api.award({ eventId: 'base-round-1', owner: 'Мамчкин', recipient: 'Папчкин' });
assert.equal(repeated.id, issued.id);
assert.equal(api.list().length, 1);

// Use requires a request by the owner and acceptance by the other player.
api.requestUse(issued.id, 'Мамчкин');
assert.throws(() => api.respondUse(issued.id, 'Мамчкин', true), /только получатель/);
api.respondUse(issued.id, 'Папчкин', true);
assert.equal(api.get(issued.id).usedCount, 1);
assert.equal(api.get(issued.id).status, 'used');

// A request opened before expiry cannot be approved after the pass expires.
const expiring = api.award({ eventId: 'base-round-expiring', owner: 'Мамчкин', recipient: 'Папчкин', receivedAt: fixedNow });
api.requestUse(expiring.id, 'Мамчкин');
clock = expiring.expiresAt + 1;
assert.throws(() => api.respondUse(expiring.id, 'Папчкин', true), /ещё не действует|срок действия истёк/);
assert.equal(api.get(expiring.id).usedCount, 0);
clock = fixedNow;

// Explicit calendar dates are independently editable and include the full end date.
const dated = api.award({ eventId: 'base-round-dated', owner: 'Мамчкин', recipient: 'Папчкин' });
api.configureDates(dated.id, 'Мамчкин', '2026-02-02', '2026-03-05', 2);
assert.equal(new Date(api.get(dated.id).startsAt).getDate(), 2);
assert.equal(new Date(api.get(dated.id).expiresAt).getDate(), 5);
assert.equal(api.get(dated.id).usageLimit, 2);
assert.throws(() => api.configureDates(dated.id, 'Мамчкин', '2026-03-10', '2026-03-01', 2), /окончание не может быть раньше/);
const future = api.award({ eventId: 'base-round-future', owner: 'Мамчкин', recipient: 'Папчкин' });
api.configureDates(future.id, 'Мамчкин', '2026-02-10', '2026-03-10', 1);
assert.equal(api.get(future.id).status, 'scheduled', 'A future-dated pass must remain scheduled until its start date');
assert.throws(() => api.requestUse(future.id, 'Мамчкин'), /ещё не вступил в силу/);

// Configuration and voluntary transfer.
const second = api.award({ eventId: 'base-round-2', owner: 'Папчкин', recipient: 'Мамчкин' });
api.configure(second.id, 'Папчкин', 2, 3);
assert.equal(api.get(second.id).usageLimit, 3);
api.requestTransfer(second.id, 'Папчкин', 'Мамчкин');
assert.equal(api.get(second.id).owner, 'Папчкин', 'Ownership must not change before acceptance');
assert.throws(() => api.respondTransfer(second.id, 'Папчкин', true), /только указанный получатель/);
api.respondTransfer(second.id, 'Мамчкин', true);
assert.equal(api.get(second.id).owner, 'Мамчкин');
assert.ok(api.get(second.id).history.some(item => item.action === 'transfer-accepted'));

// State survives a simulated app restart.
const restarted = boot({ mp2_vip_passes_v1: values.get('mp2_vip_passes_v1') });
assert.equal(restarted.api.list().length, 5);
assert.equal(restarted.api.get(second.id).owner, 'Мамчкин');

// Legacy migration copies explicitly-issued passes but does not erase the old data.
const legacyRaw = JSON.stringify({ rewards: [
  { id: 21, receivedAt: 1760000000000, usageLimit: 2, owner: 'Мамчкин', from: 'Папчкин', customTitle: 'Обычная карта награды' },
  { id: 22, type: 'vip', vipId: 'legacy-vip-22', receivedAt: 1760000000000, usageLimit: 2, owner: 'Папчкин', customTitle: 'Явно отмеченный VIP' }
] });
const migrated = boot({ mp2_secret: legacyRaw });
assert.equal(migrated.api.list().length, 1, 'Ambiguous legacy reward cards must not be migrated as VIP');
assert.equal(migrated.api.list()[0].title, 'Явно отмеченный VIP');
assert.equal(migrated.values.get('mp2_secret'), legacyRaw);

const corruptRaw = '{not valid json';
const corrupt = boot({ mp2_vip_passes_v1: corruptRaw });
assert.equal(corrupt.values.get('mp2_vip_passes_v1_recovery'), corruptRaw, 'Unreadable VIP data must be retained as a recovery copy');

console.log('VIP verification passed: success award ledger, idempotency, use approval, voluntary transfer, configuration, restart persistence and safe legacy migration.');
