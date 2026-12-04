# Application localization

## Supported locales

- `ru` is the primary and first-run default.
- `en` is the second supported locale.
- Future locales are added by extending the supported locale list and registering their messages.

## Runtime contract

- `i18n.js` exposes `window.MPI18n` before the application script starts.
- Use `MPI18n.t(key, values)` for interface labels and system messages.
- Use `MPI18n.setLanguage('ru' | 'en')` to change the selected locale.
- The current locale is stored separately under `mp2_language_v1`.
- Missing English messages fall back to the Russian message. Unknown keys return the key so omissions are visible during testing.
- A `mp2:languagechange` event is dispatched after a successful change.

## Content and privacy boundaries

- Language preference is a UI setting; it must not be added to game progress, notes, books, or personal-media records.
- Existing game and family data keys remain unchanged.
- Public game-card translations may be stored as versioned public content in Supabase. Never store personal notes, photos, videos, audio, letters, or progress there.
- Locale changes must not rewrite existing user-authored text or personal family data.
- Russian remains the bundled fallback for offline use and missing translations.
