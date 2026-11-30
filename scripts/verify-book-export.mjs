import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('../book-export.js', import.meta.url), 'utf8');
class TestParser {
  parseFromString(input) {
    let html = input;
    const media = [];
    const re = /<(img|video|audio|source)\b[^>]*>/gi;
    for (const match of input.matchAll(re)) {
      let tag = match[0];
      const element = {
        getAttribute(name) {
          const value = new RegExp('\\b' + name + '="([^"]*)"', 'i').exec(tag);
          return value ? value[1] : '';
        },
        setAttribute(name, value) {
          const escaped = String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
          const updated = tag.replace(new RegExp('\\b' + name + '="[^"]*"', 'i'), name + '="' + escaped + '"');
          html = html.replace(tag, updated);
          tag = updated;
        }
      };
      media.push(element);
    }
    const documentElement = {};
    Object.defineProperty(documentElement, 'outerHTML', { get: () => html });
    return {
      documentElement,
      querySelector(selector) {
        if (selector === 'title') return { textContent: (/<title>([\s\S]*?)<\/title>/i.exec(html)||[])[1] || '' };
        return null;
      },
      querySelectorAll(selector) { return selector.startsWith('button') ? [] : media; },
      createElement() { return { className:'', textContent:'', replaceWith(){} }; }
    };
  }
}
const window = {};
const fakeBlob = new Blob([new Uint8Array([9,8,7])], {type:'image/jpeg'});
const fakeFetch = async src => ({ok:true,blob:async()=>fakeBlob});
runInNewContext(source, { window, DOMParser: TestParser, TextEncoder, Uint8Array, Uint32Array, Blob, atob, btoa, fetch:fakeFetch, decodeURIComponent, Map, String, Number, Error });
const image = 'data:image/png;base64,AQIDBA==';
const audio = 'data:audio/mpeg;base64,BQYHCA==';
const html = '<!doctype html><html><head><title>Тестовая книга</title><style>body{color:#222}</style></head><body><img src="' + image + '"><video controls src="data:video/mp4;base64,CQ=="></video><audio src="' + audio + '"></audio></body></html>';
const standalone = await window.MPBookExport.createStandaloneHtml(html);
assert.equal(standalone.type, 'text/html;charset=utf-8');
const standaloneText = await standalone.text();
assert.ok(standaloneText.includes('src="data:image/png;base64,AQIDBA=="'), 'Standalone HTML must keep embedded media so it opens without extracting an archive');
assert.ok(standaloneText.includes('Тестовая книга'));
const blobStandalone = await window.MPBookExport.createStandaloneHtml('<html><head></head><body><img src="blob:temporary"></body></html>');
const blobStandaloneText = await blobStandalone.text();
assert.ok(blobStandaloneText.includes('data:image/jpeg;base64,'), 'Temporary media URLs must be embedded into the standalone HTML');
assert.ok(!blobStandaloneText.includes('blob:temporary'), 'Temporary object URLs must not remain in the exported HTML');
const blob = await window.MPBookExport.createZip(html);
assert.equal(blob.type, 'application/zip');
const bytes = new Uint8Array(await blob.arrayBuffer());
const view = new DataView(bytes.buffer);
const decoder = new TextDecoder();
const files = new Map();
let offset = 0;
while (offset + 4 <= bytes.length && view.getUint32(offset, true) === 0x04034b50) {
  const size = view.getUint32(offset + 18, true);
  const nameLength = view.getUint16(offset + 26, true);
  const extraLength = view.getUint16(offset + 28, true);
  const nameStart = offset + 30;
  const name = decoder.decode(bytes.slice(nameStart, nameStart + nameLength));
  const dataStart = nameStart + nameLength + extraLength;
  files.set(name, bytes.slice(dataStart, dataStart + size));
  offset = dataStart + size;
}
assert.ok(files.has('index.html'));
assert.ok(files.has('media/images/0001.png'));
assert.ok(files.has('media/video/0002.mp4'));
assert.ok(files.has('media/audio/0003.mp3'));
assert.ok(files.has('ПРОЧИТАЙТЕ.txt'));
const endOffset = bytes.length - 22;
assert.equal(view.getUint32(endOffset, true), 0x06054b50, 'ZIP end-of-central-directory record must exist');
assert.equal(view.getUint16(endOffset + 10, true), files.size, 'ZIP central directory file count must match extracted local entries');
const centralOffset = view.getUint32(endOffset + 16, true);
assert.equal(view.getUint32(centralOffset, true), 0x02014b50, 'ZIP central directory must point to a valid entry');
const exportedHtml = decoder.decode(files.get('index.html'));
assert.ok(exportedHtml.includes('src="media/images/0001.png"'));
assert.ok(!exportedHtml.includes('data:image/png'));
assert.deepEqual([...files.get('media/images/0001.png')], [1,2,3,4]);
assert.deepEqual([...files.get('media/audio/0003.mp3')], [5,6,7,8]);
await assert.rejects(() => window.MPBookExport.createZip('<html><head><title>x</title></head><body><img src="blob:temporary"></body></html>'), /внешняя или временная ссылка/);
console.log('Book export verification passed: ZIP structure, embedded image/video/audio assets, relative offline paths and rejection of temporary external media.');
