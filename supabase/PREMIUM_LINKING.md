# Premium account linking

This is the database foundation for one Premium entitlement shared by the Telegram Mini App and the separately installed Android app.

## Security model

- Telegram user ID is the account key.
- The bot webhook authenticates Telegram messages using the existing webhook secret.
- The bot will issue a random, short-lived, single-use linking code. Only its SHA-256 hash is stored in `telegram_link_codes`.
- Android exchanges the code through the Edge Function. The server consumes it atomically and issues a random device bearer token; only the token hash is stored.
- Device entitlement checks are server-side. The app must not decide Premium status from local preferences or request payload fields.
- Public/anon/authenticated database roles have no access to linking, entitlement, or device tables/RPCs. Only the Edge Function service role may use them.
- The administrator bypass is a server-side allowlist secret (`PREMIUM_ADMIN_TELEGRAM_IDS`), never a value supplied by the app. Admins receive Premium without payment or expiry. The administrator's numeric Telegram ID must be added to this secret before enabling the bypass.
- Family notes, photos, videos, audio, and book contents are not stored in these tables.

## Tables

- `telegram_link_codes`: hashed, expiring, single-use linking codes.
- `linked_devices`: hashed, revocable Android device tokens.
- `premium_entitlements`: server-side subscription status and expiry.

## RPCs

All RPCs are executable only by `service_role`:

- `consume_telegram_link_code(code_hash)`: atomically consumes one valid code and returns its Telegram user ID.
- `create_linked_device(...)`: stores a hashed device token with an expiry.
- `get_device_entitlement(token_hash)`: returns the linked Telegram account's current entitlement. The Edge Function must apply the admin allowlist separately.

## Remaining implementation

1. Add `PREMIUM_ADMIN_TELEGRAM_IDS` to Supabase Edge Function secrets. It is a comma-separated list of numeric Telegram IDs; do not commit it.
2. Extend the existing `telegram-bot` function with the bot linking command and authenticated device-link/status actions.
3. Add the Android link screen and secure token storage.
4. Implement Telegram Stars recurring subscription events, payment reconciliation, expiry, and support commands.
5. Protect all paid deck/book/export content with server-side entitlement checks. Hiding buttons is not access control.

This migration is intentionally only the database foundation. It does not activate payment, admin access, or Premium in clients by itself.
