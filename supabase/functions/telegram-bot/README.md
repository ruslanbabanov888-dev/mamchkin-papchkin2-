# Telegram bot (Supabase Edge Function)

This Edge Function keeps the Telegram bot connected to the Mamchkin & Papchkin Mini App.

## Runtime secrets

Configure these in Supabase Edge Function secrets. Never commit their values:

- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_WEBHOOK_SECRET`

The function intentionally has `verify_jwt = false` because Telegram sends webhook requests, not Supabase user JWTs. The handler authenticates webhook calls using Telegram's `X-Telegram-Bot-Api-Secret-Token` header and the configured webhook secret. Keep both secrets private.

## Current behavior

- `/start`: greeting and a Web App button to the GitHub Pages app.
- `/help`, `/about`, `/language`, `/privacy`: static replies.
- Registers the Telegram command menu on function startup.
- A POST with `x-setup-key` equal to the webhook secret registers the Telegram webhook.
- GET reports service configuration and confirms that no persistent Supabase archive or personal-media storage is used.
- A multipart `send_file` request accepts only an HTML family book or PNG VIP card, up to 20 MiB, from the exact GitHub Pages origin and only with valid Telegram Mini App init data.
- Files are forwarded to the user's private Telegram chat after the app's explicit confirmation. For a browser family-book download, the function returns a signed link that expires after 10 minutes; the link can be reused until it expires.
- The function does not write personal files to Supabase Storage or the database. Telegram retains delivered documents in the user's chat under Telegram's own policies.
- Webhook messages are processed only for supported bot commands; personal notes, photos, videos, and audio are not stored by the function.

## Premium payments

Telegram Stars subscription processing is not implemented yet. When added, this function may be extended for invoice and payment updates, but personal family content must remain outside the payment backend.

## Deployment

Deploy only after reviewing the diff and confirming the runtime secrets are present. Do not commit secret values.
