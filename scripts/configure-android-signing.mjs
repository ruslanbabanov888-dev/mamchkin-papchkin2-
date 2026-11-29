import { readFile } from 'node:fs/promises';

const path = 'android/app/build.gradle';
let gradle = await readFile(path, 'utf8');

if (!process.env.ANDROID_KEYSTORE_PATH ||
    !process.env.ANDROID_KEYSTORE_PASSWORD ||
    !process.env.ANDROID_KEY_ALIAS ||
    !process.env.ANDROID_KEY_PASSWORD) {
  throw new Error('Android signing environment is incomplete.');
}

if (!gradle.includes('buildTypes {')) {
  throw new Error('Could not find Android buildTypes block.');
}
if (gradle.includes('signingConfigs {')) {
  throw new Error('Signing configuration already exists; refusing to duplicate it.');
}

gradle = gradle.replace(
  'buildTypes {',
  `signingConfigs {
        release {
            storeFile file(System.getenv('ANDROID_KEYSTORE_PATH'))
            storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
            keyAlias System.getenv('ANDROID_KEY_ALIAS')
            keyPassword System.getenv('ANDROID_KEY_PASSWORD')
        }
    }

    buildTypes {`
);

const buildTypesIndex = gradle.indexOf('buildTypes {');
const releaseIndex = gradle.indexOf('release {', buildTypesIndex);
if (releaseIndex < 0) throw new Error('Could not find release build type.');

const insertAt = releaseIndex + 'release {'.length;
gradle = gradle.slice(0, insertAt) +
  '\n            signingConfig signingConfigs.release' +
  gradle.slice(insertAt);

await import('node:fs/promises').then(({ writeFile }) => writeFile(path, gradle));
console.log('Release signing configuration applied.');
