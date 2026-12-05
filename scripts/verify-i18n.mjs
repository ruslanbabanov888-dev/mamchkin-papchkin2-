import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('../i18n.js', import.meta.url), 'utf8');
const appSource = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const bookViewerSource = await readFile(new URL('../book-viewer.js', import.meta.url), 'utf8');
const bookExportSource = await readFile(new URL('../book-export.js', import.meta.url), 'utf8');
const printerSource = await readFile(new URL('../src/printer.js', import.meta.url), 'utf8');

class TestCustomEvent {
  constructor(type, options = {}) {
    this.type = type;
    this.detail = options.detail;
  }
}

function boot(seed = {}) {
  const values = new Map(Object.entries(seed));
  const events = [];
  const document = { documentElement: { lang: 'ru' } };
  const window = {
    document,
    CustomEvent: TestCustomEvent,
    dispatchEvent(event) { events.push(event); },
    localStorage: {
      getItem(key) { return values.has(key) ? values.get(key) : null; },
      setItem(key, value) { values.set(key, String(value)); }
    }
  };
  runInNewContext(source, { window, Object, String, Array });
  return { api: window.MPI18n, values, events, document };
}

const fresh = boot();
assert.equal(fresh.api.getLanguage(), 'ru', 'Russian must be the first-run default');
assert.equal(fresh.document.documentElement.lang, 'ru', 'The document language must match the saved locale');
assert.equal(Array.from(fresh.api.getSupportedLanguages()).join(','), 'ru,en');
assert.equal(fresh.api.t('language.title'), 'Язык приложения');
assert.equal(fresh.api.t('missing.key'), 'missing.key', 'Unknown keys must remain visible for diagnostics');

assert.equal(fresh.api.setLanguage('en'), true);
assert.equal(fresh.api.getLanguage(), 'en');
assert.equal(fresh.document.documentElement.lang, 'en', 'Changing language must update the document language');
assert.equal(fresh.values.get('mp2_language_v1'), 'en', 'Language preference must use its own storage key');
assert.equal(fresh.api.t('language.title'), 'App language');
assert.equal(fresh.api.t('common.save'), 'Save');
assert.equal(fresh.events.at(-1).type, 'mp2:languagechange');
assert.equal(fresh.events.at(-1).detail.language, 'en');

fresh.api.addMessages('ru', { 'test.ru-only': 'Русский резерв' });
fresh.api.addMessages('en', { 'test.fallback': 'English fallback test', 'test.greeting': 'Hello {name}' });
assert.equal(fresh.api.t('test.fallback'), 'English fallback test');
assert.equal(fresh.api.t('test.ru-only'), 'Русский резерв', 'Missing English messages must fall back to Russian');
assert.equal(fresh.api.t('test.greeting', { name: 'Boss' }), 'Hello Boss');
assert.equal(fresh.api.t('common.back'), 'Back');

assert.equal(fresh.api.setLanguage('fr'), false, 'Unsupported languages must not replace the current language');
assert.equal(fresh.api.getLanguage(), 'en');

const restored = boot({ mp2_language_v1: 'en-US' });
assert.equal(restored.api.getLanguage(), 'en', 'Stored locale tags must normalize to their base language');
assert.equal(restored.document.documentElement.lang, 'en', 'The restored locale must set the document language');

const fallback = boot({ mp2_language_v1: 'fr-FR' });
assert.equal(fallback.api.getLanguage(), 'ru', 'Unsupported saved languages must fall back to Russian');

const brokenStorage = {
  CustomEvent: TestCustomEvent,
  dispatchEvent() {},
  localStorage: {
    getItem() { throw new Error('storage unavailable'); },
    setItem() { throw new Error('storage unavailable'); }
  }
};
runInNewContext(source, { window: brokenStorage, Object, String, Array });
assert.equal(brokenStorage.MPI18n.getLanguage(), 'ru');
assert.equal(brokenStorage.MPI18n.setLanguage('en'), true, 'Language switching must remain usable without storage');

console.log('Localization verification passed: Russian default, English selection, persistence, document language, locale normalization, fallback and storage failure handling.');

for (const key of ['home.kicker', 'home.continue', 'home.notesTitle', 'home.chooseMode', 'home.waitingTitle', 'home.teamTitle', 'home.secretTitle', 'home.memoryTitle', 'nav.home', 'nav.rules']) {
  assert.ok(appSource.includes(`MPI18n.t('${key}')`), `The app shell must use the localized key ${key}`);
  assert.ok(source.includes(`'${key}'`), `The localization runtime must define ${key}`);
}
console.log('Localized app shell verification passed: home screen, mode cards and primary navigation use translation keys.');

for (const key of ['game.choosePlayer', 'game.success', 'game.fail', 'game.timer.start', 'game.hint.goal', 'game.deck.challenge', 'game.deck.reward', 'game.deck.care']) assert.ok(source.includes(`'${key}'`), `Missing translation: ${key}`);
for (const key of ['game.choosePlayer', 'game.success', 'game.timer.start', 'game.hint.goal']) assert.ok(appSource.includes(`MPI18n.t('${key}')`), `Missing app translation usage: ${key}`);
console.log('Base game interface localization checks passed.');
for (let number = 1; number <= 70; number += 1) {
  assert.ok(source.includes(`"card.${number}.title"`), `Missing English title for base card ${number}`);
  assert.ok(source.includes(`"card.${number}.description"`), `Missing English description for base card ${number}`);
}
for (let number = 1; number <= 30; number += 1) {
  assert.ok(source.includes(`"hint.card.${number}"`), `Missing English challenge hint ${number}`);
}
const localizedCareCard = fresh.api.localizeCard({
  number: 31, title: 'Запасной комплект', description: 'Подготовь чистую одежду', tag: 'Ночной уход'
});
assert.equal(localizedCareCard.title, 'Backup Outfit');
assert.equal(localizedCareCard.description, "Prepare clean clothes; if they're already ready, check the spare set in the bag.");
assert.equal(localizedCareCard.tag, 'Ночной уход', 'Canonical tags must remain unchanged for game rules');
assert.ok(fresh.api.cardHint(1).includes('comfortable distance'));
assert.ok(fresh.api.cardHint(30).includes('supervising'));
assert.equal(fresh.api.t('game.mic.on'), 'Microphone on; audio is not recorded.');
assert.equal(fresh.api.t('game.timer.startNote'), 'You can choose the result once the timer has started.');
assert.ok(appSource.includes('MPI18n.localizeCard'));
assert.ok(appSource.includes('MPI18n.cardHint'));
assert.ok(appSource.includes("MPI18n.t('game.mic.on')"));
console.log('Base deck content localization checks passed: 70 card titles/descriptions, 30 challenge hints, metadata safety and microphone/timer copy.');


for (const key of ['app.name', 'game.home']) assert.ok(source.includes("'" + key + "'"), 'Missing translation: ' + key);
assert.ok(appSource.includes("MPI18n.t('game.home')"), 'The in-game return-to-home action must be localized');
assert.ok(appSource.includes("MPI18n.t('app.name')"), 'The app brand must follow the selected language');
assert.ok(appSource.includes('deckDisplayName(d)'), 'Deck titles must use the localized brand');
assert.ok(appSource.includes("E(MPI18n.t('app.name').toUpperCase())"), 'VIP pass brands must follow the selected language');
assert.ok(bookViewerSource.includes("window.MPI18n?.t('app.name')") && bookViewerSource.includes('esc(brandName.toUpperCase())'), 'Interactive book covers must use the localized brand');
assert.ok(bookExportSource.includes("window.MPI18n?.t('app.name')"), 'Offline archive instructions must use the localized brand');
assert.ok(printerSource.includes("window.MPI18n?.t('app.name')"), 'Shared VIP file text must use the localized brand');


for (const text of [
  "Saved on this device only",
  "Default pass duration, days (1–14)",
  "Sound & music",
  "Background music",
  "Sound effects",
  "Music volume",
  "Sound effects volume",
  "Back up",
  "Restore",
  "New game",
  "Reset all game data",
  "Change cover",
  "Download book (HTML)"
]) assert.ok(appSource.includes(text), `Missing English UI copy: ${text}`);
assert.ok(appSource.includes("MPI18n.t('home.scoreCare',{count:activeBase})") || appSource.includes('MPI18n.t("home.scoreCare",{count:activeBase})'), 'Both home player score rows must use the localized score/care label');
assert.ok(appSource.includes("Mamchkin") && appSource.includes("Papchkin"), 'Default player labels must have English display names');
assert.ok(!source.includes('Translations for the remaining screens are being added gradually.'), 'The English locale must not claim translations are still being added');
console.log('Remaining home, settings, VIP and book control localization checks passed.');
