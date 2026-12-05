import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext, Script } from 'node:vm';

const [addon, app, viewer, sw, prepare] = await Promise.all([
  readFile(new URL('../addon-i18n.js', import.meta.url), 'utf8'),
  readFile(new URL('../index.html', import.meta.url), 'utf8'),
  readFile(new URL('../book-viewer.js', import.meta.url), 'utf8'),
  readFile(new URL('../sw.js', import.meta.url), 'utf8'),
  readFile(new URL('./prepare-web.mjs', import.meta.url), 'utf8')
]);

let language = 'en';
const window = { MPI18n: { getLanguage: () => language, addMessages: () => {}, t: key => key === 'app.name' ? (language === 'en' ? 'Mamchkin & Papchkin' : 'Мамчкин и Папчкин') : key } };
runInNewContext(addon, { window, Object, Number });
assert.equal(window.MPAddonI18n.memoryCount, 40);
for (let i = 1; i <= 40; i++) {
  const localized = window.MPAddonI18n.localizeMemory(i, ['Русское название', 'Русское описание']);
  assert.equal(localized.length, 2, 'Story ' + i + ' must have a title and description');
  assert.ok(localized.every(value => typeof value === 'string' && value.length > 0), 'Story ' + i + ' must be translated');
  assert.ok(!/[А-Яа-яЁё]/.test(localized.join(' ')), 'Story ' + i + ' still contains Russian text in English mode');
}
for (let i = 0; i < 10; i++) {
  const theme = window.MPAddonI18n.localizeMemoryTheme(i, 'Русская тема');
  assert.ok(!/[А-Яа-яЁё]/.test(theme), 'Theme ' + (i + 1) + ' still contains Russian text');
}

const memoryStart = app.indexOf('memBookOpen=async function(){');
const notesStart = app.indexOf('notesBookOpen=async function(){', memoryStart);
assert.ok(memoryStart >= 0 && notesStart > memoryStart, 'Both family and notes book builders must exist');
const memoryBuilder = app.slice(memoryStart, notesStart);
const notesBuilder = app.slice(notesStart, app.indexOf('const originalNotesSave=notesSave;', notesStart));
for (const label of ['Our Family Story', 'CHAPTER ', 'Our story. From anticipation to first discoveries', 'To be continued…', 'With love, Mum and Dad']) {
  assert.ok(memoryBuilder.includes(label), 'Family book is missing English label: ' + label);
}
assert.ok(memoryBuilder.includes('localizeMemory(i,MC[i-1])'), 'Family book must translate all preset story titles');
assert.ok(memoryBuilder.includes('mpBookEscape(c.note)'), 'User-authored story notes must be preserved verbatim');
assert.ok(!memoryBuilder.includes('localizeMemory(c.note)'), 'User-authored story notes must never be auto-translated');
assert.ok(notesBuilder.includes("en?'Contents':'Хронология'"), 'Notes book contents heading must be localized');
assert.ok(notesBuilder.includes("mpBookEscape(n.body||'')"), 'User-authored notes must be preserved verbatim');
assert.ok(app.includes("fallback=en?'Our Little Big Story':'Маленькая большая история'"), 'Default family book title must follow the selected language');
assert.ok(app.includes("t('Сохранить HTML','Save HTML')") && app.includes("t('Сохранить / распечатать PDF','Save / print PDF')") && app.includes("t('Закрыть книгу','Close book')"), 'Legacy book controls must also be localized');

class FakeDOMParser {
  parseFromString(source) {
    const isNotes = source.includes('class="index"');
    const note = {
      textContent: 'Мой личный текст — оставить как есть',
      outerHTML: '<article class="page"><h2>Моя личная заметка</h2><p>Мой личный текст — оставить как есть</p></article>',
      querySelector(selector) {
        if (selector === 'h2') return { textContent: 'Моя личная заметка' };
        if (selector === '.date') return { textContent: '5 декабря 2026 г.' };
        return null;
      }
    };
    return {
      title: (/<title>([\s\S]*?)<\/title>/i.exec(source) || [])[1] || '',
      documentElement: { outerHTML: source },
      querySelector(selector) { return selector === '.index' && isNotes ? {} : null; },
      querySelectorAll(selector) {
        if (selector === 'article.page' && isNotes) return [note];
        return [];
      }
    };
  }
}
runInNewContext(viewer, { window, DOMParser: FakeDOMParser, Object, String, Array, JSON, RegExp, Math });
const family = window.MPBookViewer.decorate('<html><head><title>Our Little Big Story</title></head><body></body></html>', { title: 'Our Little Big Story' });
const familyScript = /<script>([\s\S]*?)<\/script>/.exec(family)?.[1];
assert.ok(familyScript, 'Family book viewer must include its page-turning script');
new Script(familyScript);
for (const label of ['lang="en"', 'FAMILY BOOK', 'Contents', 'Cover', 'Back', 'Next', 'Bookmark', 'Favourite', 'Animation']) {
  assert.ok(family.includes(label), 'English family book viewer is missing: ' + label);
}
const notes = window.MPBookViewer.decorate('<html><head><title>Our Family Notes Book</title></head><body><section class="index"></section></body></html>', { title: 'Our Family Notes Book' });
const notesScript = /<script>([\s\S]*?)<\/script>/.exec(notes)?.[1];
assert.ok(notesScript, 'Notes book viewer must include its page-turning script');
new Script(notesScript);
for (const label of ['NOTES BOOK', 'Contents', 'Find an entry…', 'Bookmarks', 'Favourites']) {
  assert.ok(notes.includes(label), 'English notes book viewer is missing: ' + label);
}
assert.ok(notes.includes('Моя личная заметка') && notes.includes('Мой личный текст — оставить как есть'), 'Personal note title and body must remain unchanged');

assert.ok(viewer.includes("tr('КНИГА<br><strong>ЗАМЕТОК</strong>','NOTES<br><strong>BOOK</strong>')"), 'The word BOOK must appear on the English Notes Book cover');
assert.ok(viewer.includes("tr('СЕМЕЙНАЯ КНИГА','FAMILY BOOK')"), 'The word BOOK must appear on the English Family Book cover');
assert.ok(viewer.includes("tr('Содержание','Contents')"), 'The contents heading must be translated as Contents');
assert.ok(viewer.includes("tr('Обложка','Cover')") && viewer.includes("tr('← Назад','← Back')") && viewer.includes("tr('Вперёд →','Next →')"), 'Book navigation labels must be localized');
const activeMemoryScreen=app.slice(app.lastIndexOf('mv=function(){'),app.indexOf('};\nA.mi=function',app.lastIndexOf('mv=function(){')));
assert.ok(activeMemoryScreen.includes('localizeMemory(i,MC[i-1])') && activeMemoryScreen.includes('localizeMemoryTheme(i,MT[i])'), 'The active Save Mode renderer must use localized story and theme data');
assert.ok(activeMemoryScreen.includes("t('Изменить название книги','Rename book')") && activeMemoryScreen.includes("t('Предпросмотр семейной книги','Preview family book')"), 'Save Mode book actions must use the selected language');
assert.ok(sw.includes("'addon-i18n.js'") && prepare.includes("'addon-i18n.js'"), 'Story translations must be available offline and in the Android package');

language = 'ru';
const russian = window.MPBookViewer.decorate('<html><head><title>Маленькая большая история</title></head><body></body></html>', { title: 'Маленькая большая история' });
assert.ok(russian.includes('lang="ru"') && russian.includes('СЕМЕЙНАЯ КНИГА') && russian.includes('Содержание'), 'Russian book UI must remain Russian');

assert.ok(sw.includes('mamchkin-papchkin-v13') && sw.includes("'addon-i18n.js'"), 'Updated translations must be cached for offline use');
assert.ok(prepare.includes("'addon-i18n.js'"), 'Android WebView package must include the memory-card translation bundle');
console.log('Book localization verification passed: all 40 stories and themes, family and notes books, contents, controls, offline assets and user-authored text preservation.');
