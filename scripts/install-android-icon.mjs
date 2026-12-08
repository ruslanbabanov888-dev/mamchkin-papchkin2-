import { cp, copyFile, mkdir, readdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const source = resolve(root, 'android-res');
const target = resolve(root, 'android/app/src/main/res');

for (const file of ['ic_launcher.png', 'ic_launcher_round.png']) {
  try {
    await (await import('node:fs/promises')).access(resolve(root, file));
  } catch {
    throw new Error(`Missing required launcher asset: ${file}`);
  }
}

await mkdir(target, { recursive: true });
for (const entry of await readdir(source, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  await cp(resolve(source, entry.name), resolve(target, entry.name), { recursive: true, force: true });
}

// Install the silver vector foreground for Android adaptive launcher icons.
// Keep the previous rose-gold PNG artwork untouched as a fallback/backup.
await mkdir(resolve(target, 'drawable'), { recursive: true });
await copyFile(
  resolve(source, 'drawable/ic_launcher_foreground.xml'),
  resolve(target, 'drawable/ic_launcher_foreground.xml')
);
await rm(resolve(target, 'drawable-v24/ic_launcher_foreground.xml'), { force: true });

for (const density of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
  const dir = resolve(target, `mipmap-${density}`);
  await mkdir(dir, { recursive: true });
  await copyFile(resolve(root, 'ic_launcher.png'), resolve(dir, 'ic_launcher.png'));
  await copyFile(resolve(root, 'ic_launcher_round.png'), resolve(dir, 'ic_launcher_round.png'));
}

console.log('Installed silver MP adaptive launcher icon; legacy rose-gold PNGs retained.');
