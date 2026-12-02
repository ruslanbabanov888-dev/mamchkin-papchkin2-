# Telegram Mini App, personal backup and localization plan

## Product target

Keep one product with two clients:
- Telegram Mini App (web client).
- Standalone Android APK (Capacitor client).

Both clients use the same versioned web application and content catalog where possible. APK updates still require Android package installation and the same signing key; Mini App web updates do not require reinstalling.

## Personal media and privacy boundary

Personal photos, videos, audio recordings, notes, captions and family-book entries must not be uploaded to Supabase or any shared application storage by default. Existing local storage remains the source of truth until a user explicitly enables backup.

Telegram Mini Apps cannot read or write a user's Saved Messages or private chats as a general cloud-drive API. The Bot API also does not expose arbitrary chat history. Therefore the first Telegram-backed backup design is an explicitly connected private channel owned by the user:
1. User creates a private Telegram channel for their family archive.
2. User adds the official project bot as an administrator with permission to post messages.
3. The user links that channel to their app account through a backend flow.
4. The backend validates the channel and Telegram identity; it stores only the mapping and backup manifest metadata.
5. The bot uploads encrypted backup packages or individual media files to that user's channel.
6. Restore is available only after the same Telegram account is authenticated and the linked channel is revalidated.

Do not treat Telegram as unlimited or guaranteed permanent storage. Apply documented Bot API upload/download limits, show backup size/status, retry failed uploads, and never delete local files after backup. Large-file support must be evaluated separately (including whether a self-hosted Telegram Bot API server is justified).

If a private channel proves too difficult for users, evaluate the bot's one-to-one chat as a simpler alternative, but explain that it is a bot conversation, not Saved Messages. Do not silently switch storage models.

## Account and purchases

Use Telegram Mini App initData verification on the backend. Never trust client-supplied Telegram user IDs or purchase flags. Verify successful Telegram Stars payments server-side and maintain an entitlement ledger keyed to a stable internal account. The APK must link to that account through a secure Telegram login/linking flow; it receives entitlements, not Stars. Never expose the bot token or payment secrets in client code.

Do not make cross-client purchases appear complete until the backend verification and account-linking flow exists. Preserve offline access to already verified entitlements on the device.

## Localization scope

Supported UI/content locales:
- `ru` — Russian (default)
- `en` — English
- `es` — Spanish
- `pt` — Portuguese
- `de` — German
- `fr` — French
- `tr` — Turkish

Translate all authored application UI, navigation, settings, help, deck names, card titles/descriptions, prompts, notifications, book interface labels, VIP pass interface and export controls. Do not translate user-authored names, notes, captions, story text, media, or family-book content. Locale-aware dates and numbers should use Intl APIs. Persist language choice locally and use Telegram language_code only as an initial suggestion, not as a forced override.

## Implementation stages

1. **Foundation:** add locale catalog and language selection; default to Russian; persist selected locale; provide fallback to Russian; keep user-authored content untouched.
2. **Content localization:** translate base and add-on decks and all fixed UI copy; add completeness checks for all seven locales.
3. **Telegram client:** add Telegram WebApp SDK initialization, safe-area/theme integration, and backend initData validation.
4. **Personal backup:** implement private-channel linking, backup manifest, chunking/size limits, retry/resume, restore preview, and explicit consent. Keep local data until restore is verified.
5. **Shared entitlements:** server-verified Stars purchases and secure APK account linking.
6. **Release gates:** automated locale completeness checks, Telegram auth/payment security tests, Android build/signature checks, and manual device tests.

## Non-negotiable safeguards

- Do not change the base game's 70-card mechanics or existing add-on content while building infrastructure.
- Do not upload personal media to Supabase.
- Do not merge to `main`, publish a release, or replace the signed APK without explicit approval.
- Never claim a backup, purchase, restore, or translation is complete until it has been implemented and tested.
