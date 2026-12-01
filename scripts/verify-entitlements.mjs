import assert from 'node:assert/strict';
import { createEntitlementManager, ENTITLEMENT_KEYS } from '../src/entitlements.js';

const products = {
  waiting: 'test.waiting',
  team: 'test.team',
  secret: 'test.secret',
  save: 'test.save',
  bundle: 'test.bundle',
  memoryBook: 'test.memory',
};
const placements = {
  waiting: 'test.ad.waiting',
  team: 'test.ad.team',
  secret: 'test.ad.secret',
  save: 'test.ad.save',
  memoryPreview: 'test.ad.memory-preview',
};
let owned = [];
let adEarned = true;
let adCalls = 0;
const manager = createEntitlementManager({
  productIds: products,
  adPlacementIds: placements,
  payBridge: {
    async getOwnedProductIds() { return owned; },
    async purchase(productId) { return { status: 'confirmed', productId }; },
  },
  adsBridge: {
    async showRewardedAd({ rewardKey }) {
      adCalls += 1;
      return { earned: adEarned, rewardKey };
    },
  },
});

assert.equal(manager.hasPermanentAccess(ENTITLEMENT_KEYS.waiting), false);
assert.deepEqual(await manager.unlockForParty('waiting', 'party-1'), {
  ok: true, source: 'party_reward', deck: 'waiting', partyId: 'party-1',
});
assert.equal(manager.hasPartyAccess('waiting', 'party-1'), true);
assert.equal(adCalls, 1);
assert.equal((await manager.unlockForParty('waiting', 'party-1')).source, 'party_reward');
assert.equal(adCalls, 1, 'one rewarded view must cover the selected deck for the whole party');
assert.equal(manager.hasPartyAccess('waiting', 'party-2'), false);
const pendingGate = createEntitlementManager({ adPlacementIds: placements, adsBridge: { async showRewardedAd({ rewardKey }) { await new Promise(resolve => setTimeout(resolve, 10)); return { earned: true, rewardKey }; } } });
const firstPending = pendingGate.unlockForParty('team', 'same-party');
const secondPending = await pendingGate.unlockForParty('team', 'same-party');
assert.equal(secondPending.reason, 'reward_in_progress');
assert.equal((await firstPending).ok, true);
manager.endParty('party-1');
assert.equal(manager.hasPartyAccess('waiting', 'party-1'), false);

adEarned = false;
assert.equal((await manager.unlockForParty('team', 'party-3')).ok, false);
assert.equal(manager.hasPartyAccess('team', 'party-3'), false);
adEarned = true;

assert.equal((await manager.purchase('waiting')).ok, true);
assert.equal(manager.hasPermanentAccess(ENTITLEMENT_KEYS.waiting), true);
owned = ['test.bundle'];
await manager.refreshPurchases();
for (const deck of ['waiting', 'team', 'secret', 'save']) {
  assert.equal(manager.hasPermanentAccess(ENTITLEMENT_KEYS[deck]), true);
}
assert.equal(manager.hasPermanentAccess(ENTITLEMENT_KEYS.memoryBook), false);

const preview = await manager.openMemoryPreview();
assert.equal(preview.ok, true);
assert.equal(preview.full, false);
assert.equal(manager.getSnapshot().memoryPreview, true);
const previewCalls = adCalls;
assert.equal((await manager.openMemoryPreview()).alreadyUnlocked, true);
assert.equal(adCalls, previewCalls, 'preview must not ask for another ad during the same app session');

const unavailable = createEntitlementManager();
assert.deepEqual(await unavailable.purchase('waiting'), { ok: false, reason: 'native_pay_unavailable' });
assert.equal((await unavailable.unlockForParty('waiting', 'p')).reason, 'rewarded_ads_unavailable');

console.log('Entitlement verification passed.');
