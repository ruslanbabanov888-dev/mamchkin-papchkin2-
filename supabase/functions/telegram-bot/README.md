# Telegram bot (Supabase Edge Function)

This is the source-controlled documentation for the existing `telegram-bot` Edge Function. Its recovered source is in this directory's `index.ts`.

## Runtime secrets

Configure these in Supabase Edge Function secrets. Never commit their values:

- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_WEBHOOK_SECRET`

The function intentionally has `verify_jwt = false` because Telegram sends webhook requests, not Supabase user JWTs. The handler authenticates webhook calls using Telegram's `X-Telegram-Bot-Api-Secret-Token` header and the configured webhook secret. Keep both secrets private.

## Current behavior

- Receives optional HTML family-book backups from the Telegram Mini App.
- Validates Telegram `initData` with the bot token and rejects stale or invalid sessions.
- Accepts only HTML files up to 10 MiB from the exact GitHub Pages origin, then forwards the file directly to the user's private bot chat using `sendDocument`.
- Does not write uploaded book files to Supabase Storage or the database; the Edge Function acts only as a transient relay.

- `/start`: greeting and a Web App button to the GitHub Pages app.
- `/help`, `/about`, `/language`, `/privacy`: static replies.
- Registers the command menu on function startup.
- A POST with `x-setup-key` equal to the webhook secret registers the Telegram webhook.
- GET returns only whether the two required secrets are configured.

## Deployment

This repository copy does not deploy automatically. Deploy only after reviewing the diff and confirming the runtime secrets are present. Do not deploy this source automatically as part of the website workflow until a separate, secret-safe Supabase deployment workflow is configured.
