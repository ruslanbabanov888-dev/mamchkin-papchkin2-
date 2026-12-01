import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const javaDir = resolve(root, 'android/app/src/main/java/ru/mamchkinpapchkin/app');
const pluginPath = resolve(javaDir, 'YandexRewardedAdsPlugin.java');
const activityPath = resolve(javaDir, 'MainActivity.java');
const settingsPath = resolve(root, 'android/settings.gradle');
const appGradlePath = resolve(root, 'android/app/build.gradle');
const manifestPath = resolve(root, 'android/app/src/main/AndroidManifest.xml');

await mkdir(javaDir, { recursive: true });

let settings = await readFile(settingsPath, 'utf8');
if (!settings.includes('https://ads.maven.yandex.net/')) {
  const dependencyBlock = settings.indexOf('dependencyResolutionManagement');
  if (dependencyBlock < 0) throw new Error('settings.gradle: dependencyResolutionManagement block not found');
  const repositoriesMarker = 'repositories {';
  const start = settings.indexOf(repositoriesMarker, dependencyBlock);
  if (start < 0) throw new Error('settings.gradle: dependency repositories block not found');
  const insertAt = start + repositoriesMarker.length;
  settings = settings.slice(0, insertAt) + `
            maven {
                url = uri("https://ads.maven.yandex.net/")
                content {
                    includeGroup("com.yandex.android")
                    includeGroupAndSubgroups("com.yandex.ads")
                }
            }` + settings.slice(insertAt);
  await writeFile(settingsPath, settings, 'utf8');
}

let appGradle = await readFile(appGradlePath, 'utf8');
if (!appGradle.includes("com.yandex.android:mobileads:8.7.0")) {
  const dependenciesMarker = 'dependencies {';
  const start = appGradle.indexOf(dependenciesMarker);
  if (start < 0) throw new Error('app/build.gradle: dependencies block not found');
  const insertAt = start + dependenciesMarker.length;
  appGradle = appGradle.slice(0, insertAt) + `
    implementation 'com.yandex.android:mobileads:8.7.0'` + appGradle.slice(insertAt);
  await writeFile(appGradlePath, appGradle, 'utf8');
}

let manifest = await readFile(manifestPath, 'utf8');
if (!manifest.includes('com.yandex.mobile.ads.AUTOMATIC_SDK_INITIALIZATION')) {
  const marker = '<application';
  const start = manifest.indexOf(marker);
  if (start < 0) throw new Error('AndroidManifest.xml: application element not found');
  const end = manifest.indexOf('>', start);
  manifest = manifest.slice(0, end + 1) + `
        <!-- Ads stay disabled until the app explicitly supplies approved privacy settings. -->
        <meta-data
            android:name="com.yandex.mobile.ads.AUTOMATIC_SDK_INITIALIZATION"
            android:value="false" />` + manifest.slice(end + 1);
  await writeFile(manifestPath, manifest, 'utf8');
}

const plugin = `package ru.mamchkinpapchkin.app;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import com.yandex.mobile.ads.common.AdError;
import com.yandex.mobile.ads.common.AdRequest;
import com.yandex.mobile.ads.common.AdRequestError;
import com.yandex.mobile.ads.common.ImpressionData;
import com.yandex.mobile.ads.common.Reward;
import com.yandex.mobile.ads.common.YandexAds;
import com.yandex.mobile.ads.rewarded.RewardedAd;
import com.yandex.mobile.ads.rewarded.RewardedAdEventListener;
import com.yandex.mobile.ads.rewarded.RewardedAdLoadListener;
import com.yandex.mobile.ads.rewarded.RewardedAdLoader;

@CapacitorPlugin(name = "YandexRewardedAds")
public class YandexRewardedAdsPlugin extends Plugin {
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private RewardedAdLoader loader;
    private RewardedAd loadedAd;
    private boolean initialized = false;
    private boolean requestInProgress = false;
    private boolean rewardEarned = false;
    private boolean resultSent = false;
    private PluginCall activeCall;
    private String activeRewardKey;

    @PluginMethod
    public void initializeAds(PluginCall call) {
        Boolean ageRestricted = call.getBoolean("ageRestricted");
        Boolean userConsent = call.getBoolean("userConsent");
        Boolean locationTracking = call.getBoolean("locationTracking");
        if (ageRestricted == null || userConsent == null || locationTracking == null) {
            call.reject("Перед инициализацией рекламы необходимо явно передать ageRestricted, userConsent и locationTracking");
            return;
        }
        if (initialized) {
            JSObject result = new JSObject();
            result.put("initialized", true);
            call.resolve(result);
            return;
        }
        try {
            YandexAds.setAgeRestricted(ageRestricted);
            YandexAds.setUserConsent(userConsent);
            YandexAds.setLocationTracking(locationTracking);
            YandexAds.initialize(getContext().getApplicationContext(), () -> mainHandler.post(() -> {
                initialized = true;
                JSObject result = new JSObject();
                result.put("initialized", true);
                result.put("sdkVersion", YandexAds.getLibraryVersion());
                call.resolve(result);
            }));
        } catch (Exception error) {
            call.reject("Не удалось инициализировать рекламный SDK", error);
        }
    }

    @PluginMethod
    public void showRewardedAd(PluginCall call) {
        String adUnitId = call.getString("placementId");
        String rewardKey = call.getString("rewardKey");
        if (!initialized) {
            call.reject("Рекламный SDK ещё не инициализирован с настройками конфиденциальности");
            return;
        }
        if (adUnitId == null || adUnitId.trim().isEmpty() || rewardKey == null || rewardKey.trim().isEmpty()) {
            call.reject("Не заданы рекламный блок или ключ награды");
            return;
        }
        if (requestInProgress) {
            call.reject("Другая рекламная награда уже обрабатывается");
            return;
        }
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            call.reject("Нет активного экрана для показа рекламы");
            return;
        }

        requestInProgress = true;
        rewardEarned = false;
        resultSent = false;
        activeCall = call;
        activeRewardKey = rewardKey;
        loader = new RewardedAdLoader(activity);
        call.setKeepAlive(true);

        try {
            AdRequest request = new AdRequest.Builder(adUnitId).build();
            loader.loadAd(request, new RewardedAdLoadListener() {
                @Override
                public void onAdLoaded(@NonNull RewardedAd ad) {
                    loadedAd = ad;
                    ad.setAdEventListener(new RewardedAdEventListener() {
                        @Override public void onAdShown() { }

                        @Override
                        public void onAdFailedToShow(@NonNull AdError error) {
                            finishReward(false, "ad_failed_to_show");
                        }

                        @Override
                        public void onAdDismissed() {
                            finishReward(rewardEarned, rewardEarned ? null : "reward_not_earned");
                        }

                        @Override public void onAdClicked() { }

                        @Override
                        public void onAdImpression(@Nullable ImpressionData impressionData) { }

                        @Override
                        public void onRewarded(@NonNull Reward reward) {
                            rewardEarned = true;
                        }
                    });
                    Activity current = getActivity();
                    if (current == null || current.isFinishing()) {
                        finishReward(false, "activity_unavailable");
                        return;
                    }
                    ad.show(current);
                }

                @Override
                public void onAdFailedToLoad(@NonNull AdRequestError error) {
                    finishReward(false, "ad_failed_to_load");
                }
            });
        } catch (Exception error) {
            finishReward(false, "ad_request_exception");
        }
    }

    private void finishReward(boolean earned, @Nullable String reason) {
        mainHandler.post(() -> {
            if (resultSent) return;
            resultSent = true;
            if (loadedAd != null) {
                loadedAd.setAdEventListener(null);
                loadedAd = null;
            }
            JSObject result = new JSObject();
            result.put("earned", earned);
            result.put("rewardKey", activeRewardKey == null ? "" : activeRewardKey);
            if (reason != null) result.put("reason", reason);
            PluginCall call = activeCall;
            activeCall = null;
            activeRewardKey = null;
            requestInProgress = false;
            loader = null;
            if (call != null) {
                call.setKeepAlive(false);
                call.resolve(result);
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        if (loadedAd != null) {
            loadedAd.setAdEventListener(null);
            loadedAd = null;
        }
        loader = null;
        if (activeCall != null && !resultSent) finishReward(false, "activity_destroyed");
        super.handleOnDestroy();
    }
}
`;
await writeFile(pluginPath, plugin, 'utf8');

let activity = await readFile(activityPath, 'utf8');
if (!activity.includes('registerPlugin(YandexRewardedAdsPlugin.class)')) {
  const marker = 'registerPlugin(DocumentSaverPlugin.class);';
  if (activity.includes(marker)) {
    activity = activity.replace(marker, marker + '\n        registerPlugin(YandexRewardedAdsPlugin.class);');
  } else {
    const classMarker = 'public class MainActivity extends BridgeActivity {';
    if (!activity.includes(classMarker)) throw new Error('MainActivity class not found for Yandex plugin registration');
    if (!activity.includes('import android.os.Bundle;')) {
      activity = activity.replace(/(package [^;]+;)/, '$1\n\nimport android.os.Bundle;');
    }
    activity = activity.replace(classMarker, classMarker + '\n    @Override\n    public void onCreate(Bundle savedInstanceState) {\n        registerPlugin(YandexRewardedAdsPlugin.class);\n        super.onCreate(savedInstanceState);\n    }');
  }
  await writeFile(activityPath, activity, 'utf8');
}

console.log('Yandex Mobile Ads 8.7.0 dependency and privacy-gated rewarded bridge installed.');
