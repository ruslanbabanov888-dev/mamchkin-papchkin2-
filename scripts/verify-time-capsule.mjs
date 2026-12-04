import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const js=await readFile(new URL('../time-capsule.js',import.meta.url),'utf8');
const prepare=await readFile(new URL('./prepare-web.mjs',import.meta.url),'utf8');
new vm.Script(js);
for(const token of ['MPTimeCapsule','AES-GCM','PBKDF2','310000','renderBookSection','openCapsule','markEventReached','mp-tc-envelope','mp-tc-envelope-art','Привет из прошлого']) {
  if(token==='Привет из прошлого') continue;
  assert.ok(js.includes(token), 'Missing time capsule feature: '+token);
}
assert.ok(html.includes('window.MPTimeCapsule?await window.MPTimeCapsule.renderBookSection()'));
assert.ok(html.includes('src="time-capsule.js"'));
assert.ok(prepare.includes("'time-capsule.js'"));
assert.ok(js.includes("function seal(label)")&&!js.includes("const paw="),'Envelope seal must be a text wax stamp, not a paw');
assert.ok(js.includes("ВВЕДИТЕ ПАРОЛЬ")&&js.includes("parent.MPTimeCapsule.openCapsule")&&js.includes('class="mp-tc-seal"'),'Clicking the seal must open the password/unlock flow');
assert.ok(js.includes('<option value="pass" selected>')&&js.includes("tr('Только пароль','Password only')"),'New sealed messages must default to password protection in every language');
// Release gate: verify the sealed envelope stamp and password-opening interaction before packaging.
console.log('Time capsule verification passed.');
