# Monetization implementation plan (RuStore Android)

This document records the agreed product rules and the staged implementation. It does not claim that production payments or ads are already active.

## Confirmed product rules

- The base game remains free.
- Four add-on decks are sold as lifetime unlocks: Waiting, Team, Secret Level, and Save Mode.
- Each add-on deck can also be opened by an optional rewarded ad for **one game party only**.
- One rewarded view unlocks the selected deck for the entire current party. No repeated ad is requested during that party.
- The party grant ends when that party ends or the app process is closed. It is not a permanent entitlement and is not restored as a purchase.
- A lifetime purchase remains available permanently through RuStore purchase restoration.
- A bundle may permanently unlock all four add-on decks; its product ID and price must be configured in RuStore Console.
- The interactive Memory Book is a separate lifetime purchase. Rewarded advertising may open a limited preview, but never grants the full book.
- The Notes Book remains free, including viewing and HTML export.
- Family photos, videos, audio, and notes remain local. They must not be uploaded to Supabase or sent to advertising/payment providers.

## Rewarded-ad experience

- Ads are shown only after the player explicitly chooses “Open for an ad”.
- The reward is issued only after the native ad SDK reports the earned-reward callback for the exact pending reward.
- Closing an ad, an impression callback, a failed load/show, or a missing callback must not unlock anything.
- A duplicate callback must not issue a second grant.
- No ad or purchase prompt may interrupt an active challenge, timer, result flow, or family interaction.
- If no ad is available, the player can continue with the free base game or retry later; no access is granted.

## Product and SDK configuration gates

Do not invent or hardcode production values. The following values must come from the respective developer consoles:

- RuStore Console application ID and unique deeplink scheme.
- RuStore product IDs and final prices for each deck, bundle, and Memory Book.
- Yandex Advertising Network app ID and rewarded ad unit IDs for each reward placement.
- Approved age/privacy classification and SDK request configuration.

SDK versions verified against official documentation on 1 December 2026:
- RuStore Pay SDK 11.2.0 with BOM 2026.10.01 is the current Kotlin/Java version.
- Yandex Mobile Ads Android SDK 8.7.0 is currently listed as latest.

Yandex Mobile Ads 8.7.0 has been added to the Android build and a native Capacitor rewarded-ad bridge is being integrated. Automatic initialization is disabled; the bridge requires explicit age-restriction, user-consent, and location-tracking flags before it can initialize. Real ad unit IDs are not hardcoded. RuStore Pay is not yet added because the app ID and unique deeplink scheme must come from RuStore Console.

Use test products and test ad placements until sandbox and physical-device acceptance is complete. Do not ship production SDK activation with placeholder IDs.

## Entitlement architecture

The new isolated JS core is in `src/entitlements.js`. It accepts injected native adapters and configuration; it does not simulate successful payments or ads in browser preview.

- Permanent purchase rights are refreshed from the native payment bridge.
- A bundle grants all four add-on decks.
- Rewarded grants are held in memory and scoped to a single `partyId` and selected deck.
- Ending a party clears its rewarded grants.
- Memory Book preview is separate from the permanent Memory Book purchase.
- The Notes Book is intentionally absent from the paid entitlement catalog.

Native adapters still need to be implemented:
- `RuStorePayBridge`: product catalog, purchase, owned purchases, restore, transaction states, and deeplink handling.
- `RewardedAdsBridge`: privacy configuration, preload/show, and exact earned/closed/failed callbacks.

The JS core is a tested foundation, not yet wired to deck UI. Until the native adapters, product IDs, and UI gating are complete, do not represent the app as monetized or submit a production build with paid content exposed.

## Release and privacy requirements

- Use RuStore Pay SDK, not the deprecated BillingClient.
- Configure privacy and age restrictions before initializing Yandex Mobile Ads.
- Declare all payment and advertising SDKs/networks in RuStore Console.
- Update the Russian privacy policy and user agreement to describe the actual SDKs and processing before enabling them.
- Do not place secrets or private credentials in client code or APK assets.
- Add and commit a package lockfile before switching CI from `npm install` to `npm ci`.
- Fix the release workflow's version/tag source before the next production release.
- Test clean install, purchase, restore, pending/cancelled/refunded states, earned/no-earned ads, party completion, process death, app upgrade, and preservation of local family data.
