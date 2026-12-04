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
assert.equal(window.MPAddonI18n.teamCounts.c, 20);\nassert.equal(window.MPAddonI18n.teamCounts.k, 10);\nassert.equal(window.MPAddonI18n.teamCounts.r, 10);
const original = ['Голос Босса', 'Исходное описание', 'Исходное условие', '30'];
assert.equal(window.MPAddonI18n.localizeModeCard('team', 'c', 0, original), original, 'Russian mode must preserve the original card reference');
language = 'en';
const translated = window.MPAddonI18n.localizeModeCard('team', 'c', 0, original);
assert.notEqual(translated, original);
assert.equal(translated[0], 'Boss Sounds');
assert.equal(translated[1], 'Make different baby sounds for 30 seconds. The others guess what they are.');
assert.equal(translated[2], 'Name at least three different sounds.');
assert.equal(translated[3], '30', 'Timer value must remain unchanged');
assert.equal(original[0], 'Голос Босса', 'Original Russian card must not be mutated');
const care = window.MPAddonI18n.localizeModeCard('team', 'k', 0, ['Бармен банды','Описание','Срок']);
assert.equal(care[0], 'Gang Bartender');
assert.equal(care[2], 'The drinks have been delivered.');
const reward = window.MPAddonI18n.localizeModeCard('team', 'r', 2, ['Главный заместитель Босса','Описание','Срок']);
assert.equal(reward[0], "The Boss's Chief Deputy");
assert.equal(window.MPAddonI18n.localizeModeCard('secret','c',0,original), original, 'Other add-on decks must not be translated by the Team Mode overlay');
assert.ok(app.includes("const displayDeck=t=>tmDeck(k,t).map((card,i)=>window.MPAddonI18n?.localizeModeCard(k,t,i,card)||card)"), 'Team Mode renderer must use the display-only translation overlay');
assert.ok(app.includes("displayDeck('c')") && app.includes("displayDeck(g.res.kind)"), 'Team Mode challenge and outcome cards must use translated display copies');
console.log('Team Mode localization verification passed: 40 cards, original payload preservation, timer integrity and renderer wiring.');
