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
- GET reports service configuration and confirms that archive and personal-media uploads are disabled.
- Multipart uploads are rejected with HTTP 410. The function has no family-book upload, media forwarding, or `sendDocument` path.
- Bot webhook messages are processed only to respond to supported commands; no personal books, photos, videos, audio, or notes are stored.

## Premium payments

Telegram Stars subscription processing is not implemented yet. When added, this function may be extended for invoice and payment updates, but personal family content must remain outside the payment backend.

## Deployment

Deploy only after reviewing the diff and confirming the runtime secrets are present. Do not commit secret values.
