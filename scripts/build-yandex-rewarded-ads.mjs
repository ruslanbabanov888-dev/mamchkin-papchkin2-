import { build } from 'esbuild';

await build({
  entryPoints: ['src/yandex-rewarded-ads.js'],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: ['es2020'],
  outfile: 'yandex-rewarded-ads.js',
  minify: true,
  sourcemap: false
});

console.log('Bundled privacy-gated Yandex rewarded bridge into yandex-rewarded-ads.js');
