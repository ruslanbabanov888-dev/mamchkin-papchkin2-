import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const native = await read('../scripts/add-android-yandex-ads.mjs');
const adapter = await read('../src/yandex-rewarded-ads.js');
const prepare = await read('./prepare-web.mjs');
const html = await read('../index.html');
const verify = await read('../.github/workflows/verify.yml');
const release = await read('../.github/workflows/android-release-rustore.yml');

assert.ok(native.includes('dependencyResolutionManagement') && native.indexOf('repositories {', native.indexOf('dependencyResolutionManagement')) > native.indexOf('dependencyResolutionManagement'), 'Yandex Maven repository must be added to dependency resolution, not plugin management');
assert.ok(native.includes('com.yandex.android:mobileads:8.7.0'), 'Yandex Mobile Ads SDK must be pinned to the verified version');
assert.ok(native.includes('com.yandex.mobile.ads.AUTOMATIC_SDK_INITIALIZATION') && native.includes('android:value="false"'), 'Yandex ads must not initialize before privacy configuration');
assert.ok(native.includes('YandexAds.setAgeRestricted(ageRestricted)') && native.includes('YandexAds.setUserConsent(userConsent)') && native.includes('YandexAds.setLocationTracking(locationTracking)'), 'Privacy flags must be explicitly applied before initialization');
assert.ok(native.includes('onRewarded(@NonNull Reward reward)') && native.includes('onAdDismissed()'), 'Reward must be distinguished from ad dismissal');
assert.ok(native.includes('finishReward(rewardEarned, rewardEarned ? null : "reward_not_earned")'), 'Ad close without earned callback must not grant reward');
assert.ok(native.includes('result.put("rewardKey", activeRewardKey'), 'Native callback must return the exact pending reward key');
assert.ok(native.includes('requestInProgress') && native.includes('resultSent'), 'Concurrent and duplicate ad callbacks must be guarded');
assert.ok(adapter.includes('result?.earned === true') && adapter.includes('result?.rewardKey'), 'JS adapter must preserve earned flag and reward correlation');
assert.ok(html.includes('src="yandex-rewarded-ads.js"'), 'The WebView must load the Yandex bridge adapter');
assert.ok(prepare.includes("'yandex-rewarded-ads.js'"), 'Bundled native adapter must be copied into WebView assets');
assert.ok(verify.includes('add-android-yandex-ads.mjs') && release.includes('add-android-yandex-ads.mjs'), 'Both Android build workflows must install the native bridge');
console.log('Yandex rewarded bridge verification passed.');
