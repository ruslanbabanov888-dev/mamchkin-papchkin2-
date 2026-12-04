import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const addon = await readFile(new URL('../addon-i18n.js', import.meta.url), 'utf8');
const app = await readFile(new URL('../index.html', import.meta.url), 'utf8');
let language = 'ru';
const messages = {};
const window = { MPI18n: {
  getLanguage: () => language,
  addMessages: (locale, values) => Object.assign(messages, values)
}};
runInNewContext(addon, { window, Object, Number });
assert.equal(window.MPAddonI18n.waitingCount, 40, 'Waiting deck must have translations for all 40 cards');
const original = { n: 1, t: 'Зеркало ожидания', x: 'Лёгкая', d: 'Исходное описание', w: 'Исходное условие' };
assert.equal(window.MPAddonI18n.localizeWaiting(original), original, 'Russian mode must return the original card unchanged');
language = 'en';
const translated = window.MPAddonI18n.localizeWaiting(original);
assert.notEqual(translated, original);
assert.equal(translated.t, 'Expectation Mirror');
assert.equal(translated.x, 'Лёгкая', 'Canonical category must remain unchanged');
assert.equal(translated.displayCategory, 'Easy');
assert.equal(translated.d, 'One player starts making funny movements while the other mirrors them. You can gently stroke the belly or act out surprise, joy and other emotions.');
assert.equal(translated.w, 'Repeat at least five movements without mistakes.');
assert.equal(original.t, 'Зеркало ожидания', 'Original Russian payload must not be mutated');
assert.ok(app.includes('<script src="i18n.js"></script><script src="addon-i18n.js"></script>'), 'Addon translations must load after the localization runtime and before the app');
assert.ok(app.includes('MPAddonI18n.localizeWaiting(WR[n-1])'), 'Waiting cards must use the display overlay');
assert.ok(app.includes('r.displayCategory||r.x') && app.includes('c.displayCategory||c.x'), 'Translated category labels must be display-only');
console.log('Addon localization verification passed: 40 Waiting cards, Russian source preservation, category safety and script wiring.');
