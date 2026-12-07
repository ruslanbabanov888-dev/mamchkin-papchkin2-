# Premium account linking

## Implemented server flow
- In the bot's private chat, `/link` issues a random 16-character hexadecimal code.
- The code expires after 10 minutes, is single-use, and only its SHA-256 hash is stored.
- Code issuance is rate-limited to one active request per Telegram account every 30 seconds.
- Android exchanges the code with the `telegram-bot` Edge Function using `action: "claim_link"`.
- The function atomically consumes the code, creates a random 256-bit device bearer token, and stores only its SHA-256 hash.
- The device token expires after 365 days. The raw token is returned once and must be stored securely by the Android client.
- `action: "premium_status"` accepts either verified Telegram Mini App init data or an Android bearer token.
- The server checks `PREMIUM_ADMIN_TELEGRAM_IDS` before the paid entitlement table. Matching IDs receive permanent Premium with no expiry and no payment.
- Regular users receive Premium only while their server-side entitlement is active and unexpired.
- No family notes, photos, videos, audio, or book content is written by these account-linking operations.

## Required Edge Function secrets
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_WEBHOOK_SECRET`
- `SUPABASE_URL` (normally injected by Supabase)
- `SUPABASE_SERVICE_ROLE_KEY` (normally injected by Supabase)
- `PREMIUM_ADMIN_TELEGRAM_IDS` (comma-separated numeric Telegram IDs; keep private)

## API
POST JSON `{"action":"claim_link","code":"...","device_label":"Android"}`
returns `device_token` once.

POST JSON `{"action":"premium_status","initData":"<Telegram.WebApp.initData>"}`
or Authorization: `Bearer <device_token>` with `{"action":"premium_status"}`.

## Still required before production activation
1. Apply both migrations in order.
2. Deploy the updated Edge Function.
3. Build and test the Android Keystore-backed token storage and in-app link/status UI on a physical device.
4. Server-side Premium checks now protect Telegram bot delivery of family books and VIP PNG exports. The app also checks Premium before opening add-on decks. However, add-on card data is currently bundled in the client, so this UI gate is not tamper-proof; move paid deck data behind an authenticated server response before treating it as strong content protection.
5. Add Telegram Stars recurring payments, renewal, expiry, refunds, and support handling.

The Android client stores its device bearer token encrypted with an AES-GCM key held by Android Keystore; the token is not written to browser localStorage. Device-token revocation is not implemented yet.\n\nThe function does not store personal family media or create a cloud archive.
