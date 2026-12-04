import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const waiting = app.slice(app.indexOf('function wv(){'), app.indexOf('/* Team and Secret modes'));
const modes = app.slice(app.indexOf('function tmRender(k){'), app.indexOf('function go()'));
assert.ok(waiting.includes("L('Игра','Game')"));
assert.ok(waiting.includes("L('Билеты','Passes')"));
assert.ok(waiting.includes("L('Начать игру','Start game')"));
assert.ok(waiting.includes("L('Кто исполняет испытание?','Who takes the challenge?')"));
assert.ok(waiting.includes("L('ИСПЫТАНИЕ №','CHALLENGE #')"));
assert.ok(modes.includes("L('Командный режим','Team Mode')"));
assert.ok(modes.includes("L('Секретный уровень','Secret Level')"));
assert.ok(modes.includes("L('Мои карты','My cards')"));
assert.ok(modes.includes("L('Заменить без штрафа','Replace without penalty')"));
assert.ok(modes.includes("L('Успех!','Success!')"));\nassert.ok(modes.includes("L('Мои карты','My cards')"));
assert.ok(!modes.includes("${L('ВЗЯТЬ КАРТУ','DRAW A CARD')}"), 'Concatenated markup must evaluate the translation helper');
assert.ok(!modes.includes("${L('ЗАПУСТИТЬ ТАЙМЕР','START TIMER')}"), 'Concatenated timer markup must evaluate the translation helper');
console.log('Add-on UI localization verification passed: Waiting, Team Mode and Secret Level navigation and controls.');
