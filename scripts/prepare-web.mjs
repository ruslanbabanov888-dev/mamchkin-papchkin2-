import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const webDir = resolve(root, 'www');

const files = [
  'index.html',
  'telegram-webapp.js',
  'notes-storage.js',
  'printer.js',
  'book-export.js',
  'book-viewer.js',
  'vip-passes.js',
  'time-capsule.js',
  'emblem.png',
  'h-waiting.jpg',
  'h-team.jpg',
  'h-secret.jpg',
  'h-memories.jpg',
  'notes-calm.webp',
  'notes-dreamer.webp',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'privacy.html',
  'agreement.html',
  'sw.js',
  'OFL-Cormorant-Garamond.txt'
];

await rm(webDir, { recursive: true, force: true });
await mkdir(webDir, { recursive: true });

for (const file of files) {
  await cp(resolve(root, file), resolve(webDir, file));
}

await cp(resolve(root, 'assets/audio'), resolve(webDir, 'assets/audio'), { recursive: true });

// Load the Telegram bridge before the application's inline scripts. The
// official Telegram SDK is harmless in ordinary browsers and enables the
// same built web bundle to run as a Mini App.
const webIndexPath = resolve(webDir, 'index.html');
let webIndex = await readFile(webIndexPath, 'utf8');
if (!webIndex.includes('telegram-webapp.js')) {
  const scripts = '<script src="https://telegram.org/js/telegram-web-app.js"></script>\\n<script src="./telegram-webapp.js"></script>\\n';
  webIndex = webIndex.replace(/<head([^>]*)>/i, match => match + '\\n' + scripts);
  await writeFile(webIndexPath, webIndex, 'utf8');
}

console.log(`Prepared ${files.length} web assets plus soundtrack directory in www/ for Capacitor and Telegram Web Apps.`);
