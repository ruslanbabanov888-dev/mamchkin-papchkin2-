/**
 * Monetization entitlement core.
 *
 * This module deliberately contains no SDK implementation and no product IDs.
 * Native RuStore Pay / Yandex adapters are injected by the Android bridge.
 * Ad grants are memory-only and scoped to one explicitly supplied game party.
 */

export const ENTITLEMENT_KEYS = Object.freeze({
  waiting: 'deck.waiting',
  team: 'deck.team',
  secret: 'deck.secret',
  save: 'deck.save',
  bundle: 'deck.bundle',
  memoryBook: 'book.memory',
});

const DECK_KEYS = Object.freeze(['waiting', 'team', 'secret', 'save']);
const CONFIRMED = new Set(['confirmed', 'purchased', 'owned']);

function normalizeIds(value) {
  return Array.isArray(value) ? value.filter((x) => typeof x === 'string' && x.length > 0) : [];
}

export function createEntitlementManager({
  payBridge = null,
  adsBridge = null,
  productIds = {},
  adPlacementIds = {},
} = {}) {
  const ownedProductIds = new Set();
  const partyGrants = new Map();
  const usedRewards = new Set();
  const pendingRewards = new Set();
  let memoryPreview = false;

  const productFor = (key) => productIds[key] || null;
  const hasBundle = () => {
    const id = productFor('bundle');
    return !!id && ownedProductIds.has(id);
  };
  const hasProduct = (key) => {
    const id = productFor(key);
    return !!id && ownedProductIds.has(id);
  };

  function hasPermanentAccess(key) {
    if (key === 'deck.bundle') return hasBundle();
    if (key === 'book.memory') return hasProduct('memoryBook');
    const deck = DECK_KEYS.find((name) => ENTITLEMENT_KEYS[name] === key);
    return !!deck && (hasProduct(deck) || hasBundle());
  }

  function hasPartyAccess(deck, partyId) {
    if (!DECK_KEYS.includes(deck) || !partyId) return false;
    return partyGrants.get(String(partyId))?.has(deck) === true;
  }

  async function refreshPurchases() {
    if (!payBridge || typeof payBridge.getOwnedProductIds !== 'function') {
      return { available: false, owned: [...ownedProductIds] };
    }
    const ids = normalizeIds(await payBridge.getOwnedProductIds());
    ownedProductIds.clear();
    for (const id of ids) ownedProductIds.add(id);
    return { available: true, owned: [...ownedProductIds] };
  }

  async function purchase(key) {
    if (!payBridge || typeof payBridge.purchase !== 'function') {
      return { ok: false, reason: 'native_pay_unavailable' };
    }
    const id = productFor(key);
    if (!id) return { ok: false, reason: 'product_not_configured' };
    const result = await payBridge.purchase(id);
    if (!result || !CONFIRMED.has(String(result.status).toLowerCase()) || result.productId !== id) {
      return { ok: false, reason: result?.status || 'purchase_not_confirmed' };
    }
    ownedProductIds.add(id);
    return { ok: true, permanent: true, productId: id };
  }

  async function unlockForParty(deck, partyId) {
    if (!DECK_KEYS.includes(deck)) return { ok: false, reason: 'unknown_deck' };
    if (!partyId) return { ok: false, reason: 'party_id_required' };
    if (hasPermanentAccess(ENTITLEMENT_KEYS[deck])) return { ok: true, source: 'purchase' };
    if (hasPartyAccess(deck, partyId)) return { ok: true, source: 'party_reward' };
    if (!adsBridge || typeof adsBridge.showRewardedAd !== 'function') {
      return { ok: false, reason: 'rewarded_ads_unavailable' };
    }
    const placementId = adPlacementIds[deck];
    if (!placementId) return { ok: false, reason: 'ad_placement_not_configured' };

    const rewardKey = deck + ':' + String(partyId);
    if (usedRewards.has(rewardKey)) return { ok: false, reason: 'reward_already_used' };
    if (pendingRewards.has(rewardKey)) return { ok: false, reason: 'reward_in_progress' };

    pendingRewards.add(rewardKey);
    try {
      const result = await adsBridge.showRewardedAd({ placementId, rewardKey });
      if (!result || result.earned !== true || result.rewardKey !== rewardKey) {
        return { ok: false, reason: result?.reason || 'reward_not_earned' };
      }

      usedRewards.add(rewardKey);
      if (!partyGrants.has(String(partyId))) partyGrants.set(String(partyId), new Set());
      partyGrants.get(String(partyId)).add(deck);
      return { ok: true, source: 'party_reward', deck, partyId: String(partyId) };
    } finally {
      pendingRewards.delete(rewardKey);
    }
  }

  function endParty(partyId) {
    if (!partyId) return false;
    const id = String(partyId);
    partyGrants.delete(id);
    for (const key of [...usedRewards]) {
      if (key.endsWith(':' + id)) usedRewards.delete(key);
    }
    return true;
  }

  async function openMemoryPreview() {
    if (hasPermanentAccess(ENTITLEMENT_KEYS.memoryBook)) {
      return { ok: true, source: 'purchase', full: true };
    }
    if (memoryPreview) return { ok: true, source: 'preview_reward', full: false, alreadyUnlocked: true };
    if (!adsBridge || typeof adsBridge.showRewardedAd !== 'function') {
      return { ok: false, reason: 'rewarded_ads_unavailable' };
    }
    const placementId = adPlacementIds.memoryPreview;
    if (!placementId) return { ok: false, reason: 'ad_placement_not_configured' };
    const rewardKey = 'memory-preview:' + Date.now() + ':' + Math.random().toString(36).slice(2);
    const result = await adsBridge.showRewardedAd({ placementId, rewardKey });
    if (!result || result.earned !== true || result.rewardKey !== rewardKey) {
      return { ok: false, reason: result?.reason || 'reward_not_earned' };
    }
    memoryPreview = true;
    return { ok: true, source: 'preview_reward', full: false };
  }

  function getSnapshot(partyId = null) {
    const permanent = Object.fromEntries(
      [...Object.entries(ENTITLEMENT_KEYS)].map(([name, key]) => [key, hasPermanentAccess(key)])
    );
    const party = Object.fromEntries(DECK_KEYS.map((deck) => [
      ENTITLEMENT_KEYS[deck],
      hasPartyAccess(deck, partyId),
    ]));
    return { permanent, party, memoryPreview };
  }

  return Object.freeze({
    refreshPurchases,
    purchase,
    hasPermanentAccess,
    hasPartyAccess,
    unlockForParty,
    endParty,
    openMemoryPreview,
    getSnapshot,
  });
}
