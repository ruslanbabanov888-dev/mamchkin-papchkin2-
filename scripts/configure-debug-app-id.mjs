import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const path = resolve(process.cwd(), 'android/app/build.gradle');
let source = await readFile(path, 'utf8');
if (!source.includes('applicationIdSuffix ".test"') && !source.includes("applicationIdSuffix '.test'")) {
  const match = /buildTypes\\s*\\{/m.exec(source);
  if (!match) throw new Error('Не найден блок buildTypes в android/app/build.gradle');
  const at = match.index + match[0].length;
  source = source.slice(0, at) + '\\n        debug { applicationIdSuffix ".test" }' + source.slice(at);
  await writeFile(path, source, 'utf8');
}
console.log('Debug APK uses a separate .test application ID and can be installed alongside the release app.');
