# Telegram bot (Supabase Edge Function)

This Edge Function keeps the Telegram bot connected to the Mamchkin & Papchkin Mini App.

## Runtime secrets

Configure these in Supabase Edge Function secrets. Never commit their values:

- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_WEBHOOK_SECRET`
- `SUPABASE_SERVICE_ROLE_KEY` (normally injected by Supabase)
- `PREMIUM_ADMIN_TELEGRAM_IDS` (comma-separated numeric Telegram IDs; never commit values)

The function intentionally has `verify_jwt = false` because Telegram sends webhook requests, not Supabase user JWTs. The handler authenticates webhook calls using Telegram's `X-Telegram-Bot-Api-Secret-Token` header and the configured webhook secret. Keep both secrets private.

## Current behavior

- `/start`: block-style inline menu with Play, Android APK download instructions, Premium, Android linking, notes, help, and privacy.
- The persistent Telegram chat menu opens the Mini App with the `Играть` button.
- Inline menu callbacks edit the existing menu message instead of filling the chat with extra messages.
- `/help`, `/about`, `/language`, `/privacy`: static replies.
- `/link` in a private chat issues a one-time Android linking code that expires after 10 minutes.
- Registers bot commands and the persistent Mini App chat-menu button on function startup.
- The webhook accepts `callback_query` and `pre_checkout_query` updates for interactive menu blocks and Telegram Stars subscriptions.
- A POST with `x-setup-key` equal to the webhook secret registers the Telegram webhook.
- GET reports service configuration and confirms that no persistent Supabase archive or personal-media storage is used.
- A multipart `send_file` request accepts only an HTML family book or PNG VIP card, up to 20 MiB, from the exact GitHub Pages origin and only with valid Telegram Mini App init data.
- Files are forwarded to the user's private Telegram chat after the app's explicit confirmation. For a browser family-book download, the function returns a signed link that expires after 10 minutes; the link can be reused until it expires.
- The function does not write personal files to Supabase Storage or the database. Telegram retains delivered documents in the user's chat under Telegram's own policies.
- Webhook messages are processed only for supported bot commands; personal notes, photos, videos, and audio are not stored by the function.

## Premium account linking

- `POST {"action":"claim_link","code":"...","device_label":"Android"}` consumes a one-time code and returns a device bearer token once.
- `POST {"action":"premium_status","initData":"..."}` checks a Telegram Mini App session, or use `Authorization: Bearer <device_token>` for Android.
- Only SHA-256 hashes of link codes and device tokens are stored in the database.
- `PREMIUM_ADMIN_TELEGRAM_IDS` is checked only inside this Edge Function. Matching accounts receive permanent Premium without payment or expiry.
- The Android app stores the device token encrypted using an AES-GCM key held by Android Keystore.
- Paid deck opening and file export must continue to call the server-authoritative Premium entitlement check.

## Premium payments

- New recurring Premium subscriptions: 99 Telegram Stars (`XTR`) per 30 days (`subscription_period = 2592000`).
- Legacy recurring subscriptions originally created at 199 Stars remain accepted for renewal processing; Telegram controls their existing renewal terms. New invoices are always issued at 99 Stars.
- Invoice links are created server-side with a signed, user-bound payload. The pre-checkout handler verifies Telegram user ID, currency, amount, and signature before approving the payment.
- `successful_payment` updates are validated and recorded in a private `premium_payments` ledger. A database RPC makes charge processing idempotent and updates the server-authoritative entitlement expiry.
- Renewals extend the entitlement using Telegram's `subscription_expiration_date`; client-side payment flags are never trusted.
- Subscribers can cancel future renewals through `editUserStarSubscription`. Already-paid access remains active until its expiry.
- `/terms` and `/paysupport` are available in the bot. Refund events are logged for support review.
- Personal family content remains outside the payment backend.

## Deployment

Deploy only after reviewing the diff and confirming the runtime secrets are present. Do not commit secret values.
