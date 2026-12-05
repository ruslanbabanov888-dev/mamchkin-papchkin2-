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

## Late overrides and book UI

- Keep the final, runtime-active implementation of every screen localized. This app has historical IIFE patches that replace earlier function assignments; editing an earlier definition does not change the UI if a later assignment wins.
- When a later patch replaces `mv`, `memBookOpen`, `tmRender`, `notesBookOpen`, or a book renderer, verify the final assignment and its generated HTML, not just the first matching function in the file.
- The Save Mode renderer and Family Archive export must use `MPAddonI18n.localizeMemory` and `localizeMemoryTheme` for preset content. User-authored notes, letters, titles, and descriptions must remain verbatim.
- Book UI chrome is localized independently of user content: cover labels such as “Book”, headings such as “Contents”, chapter/story labels, navigation, search, bookmarks, favourites, animation controls, save/share actions, and status messages.
- Secret Level’s Private Club renderer and generated VIP pass artwork must use the existing `localizeModeCard('secret', ...)` translations for preset rewards and Care cards. Custom titles, descriptions, names, and other user-authored values must not be rewritten.
- The localization verification scripts must cover the active Save Mode renderer, family and notes book output, and Secret Level VIP cards/artwork in both locales. A translation existing in `addon-i18n.js` is not sufficient unless the active renderer consumes it.
