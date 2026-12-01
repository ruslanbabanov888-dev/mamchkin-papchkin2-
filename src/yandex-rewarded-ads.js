import { registerPlugin } from '@capacitor/core';

const NativeYandexAds = registerPlugin('YandexRewardedAds');

export const YandexRewardedAds = Object.freeze({
  initialize: (privacy) => NativeYandexAds.initializeAds({
    ageRestricted: privacy?.ageRestricted,
    userConsent: privacy?.userConsent,
    locationTracking: privacy?.locationTracking
  }),
  showRewardedAd: async ({ placementId, rewardKey }) => {
    const result = await NativeYandexAds.showRewardedAd({ placementId, rewardKey });
    return {
      earned: result?.earned === true,
      rewardKey: result?.rewardKey,
      reason: result?.reason
    };
  }
});

if (typeof window !== 'undefined') {
  window.MPYandexRewardedAds = YandexRewardedAds;
}
