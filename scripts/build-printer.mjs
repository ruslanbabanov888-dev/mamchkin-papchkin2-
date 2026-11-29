import { build } from 'esbuild';

await build({
  entryPoints: ['src/printer.js'],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: ['es2020'],
  outfile: 'printer.js',
  minify: true,
  sourcemap: false
});

console.log('Bundled native document-save and printer bridge into printer.js.');
