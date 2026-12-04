/* MP_BOOK_EXPORT_V3 — standalone HTML with embedded media; legacy ZIP helper retained for tests only */
(function(){
'use strict';
const encoder=new TextEncoder();
const crcTable=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);t[n]=c>>>0}return t})();
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0}
function u16(v){return[v&255,(v>>>8)&255]}
function u32(v){return[v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255]}
function join(parts){const size=parts.reduce((n,p)=>n+p.length,0),out=new Uint8Array(size);let at=0;for(const p of parts){out.set(p,at);at+=p.length}return out}
function zipStore(files){
 if(files.length>65535)throw new Error('В книге слишком много файлов');
 const locals=[],centrals=[];let offset=0;
 for(const file of files){
  const name=encoder.encode(file.name),data=typeof file.data==='string'?encoder.encode(file.data):file.data;
  if(data.length>0xffffffff||offset>0xffffffff)throw new Error('Архив слишком большой для выбранного формата ZIP');
  const crc=crc32(data);
  const local=join([new Uint8Array([0x50,0x4b,0x03,0x04]),new Uint8Array([...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0)]),name,data]);
  locals.push(local);
  const central=join([new Uint8Array([0x50,0x4b,0x01,0x02]),new Uint8Array([...u16(20),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset)]),name]);
  centrals.push(central);offset+=local.length;
 }
 const directory=join(centrals),end=new Uint8Array([0x50,0x4b,0x05,0x06,...u16(0),...u16(0),...u16(files.length),...u16(files.length),...u32(directory.length),...u32(offset),...u16(0)]);
 return new Blob([...locals,directory,end],{type:'application/zip'});
}
function decodeDataUrl(value){
 const match=/^data:([^;,]+)?((?:;[^,]*)?),(.*)$/is.exec(value);
 if(!match)throw new Error('Не удалось прочитать встроенный медиафайл');
 const mime=(match[1]||'application/octet-stream').toLowerCase(),meta=match[2]||'',body=match[3]||'';
 let bytes;
 if(/;base64/i.test(meta)){
  const binary=atob(body.replace(/\s/g,''));bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 }else bytes=encoder.encode(decodeURIComponent(body));
 return{mime,bytes};
}
function extension(mime){
 const map={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','image/avif':'avif','audio/mpeg':'mp3','audio/mp4':'m4a','audio/aac':'aac','audio/wav':'wav','audio/ogg':'ogg','audio/webm':'weba','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'};
 return map[mime]||'bin';
}
window.MPBookExport={
 async createStandaloneHtml(html){
  if(typeof html!=='string'||!/<html[\s>]/i.test(html))throw new Error('Содержимое книги не собрано');
  const parsed=new DOMParser().parseFromString(html,'text/html');
  for(const item of parsed.querySelectorAll('img[src],video[src],audio[src],source[src]')){
   const src=item.getAttribute('src')||'';
   if(!src||src.startsWith('data:'))continue;
   if(src.startsWith('blob:')){
    const response=await fetch(src);
    if(!response.ok)throw new Error('Не удалось прочитать временное фото или аудио для экспорта');
    const blob=await response.blob(),bytes=new Uint8Array(await blob.arrayBuffer());
    let binary='';
    for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
    item.setAttribute('src','data:'+(blob.type||'application/octet-stream')+';base64,'+btoa(binary));
    continue;
   }
   throw new Error('Не удалось подготовить автономную книгу: обнаружена внешняя ссылка '+src.slice(0,80));
  }
  const charset=/<meta[^>]+charset\s*=/i.test(html)?'':'<meta charset="utf-8">';
  const offlineStyle='<style>.offline-action{display:inline-block;margin:8px;padding:8px 12px;border:1px solid #bd914d;border-radius:14px;color:#d9bd87;font:12px Arial,sans-serif}</style>';
  let standalone=html.replace(/<!doctype[^>]*>/i,'');
  standalone=standalone.replace(/<head([^>]*)>/i,match=>match+charset+offlineStyle);
  return new Blob(['<!doctype html>'+standalone],{type:'text/html;charset=utf-8'});
 },
 async createZip(html){
  if(typeof html!=='string'||!/<html[\s>]/i.test(html))throw new Error('Содержимое книги не собрано');
  const parsed=new DOMParser().parseFromString(html,'text/html');
  const title=(parsed.querySelector('title')?.textContent||'Семейная книга').trim();
  const files=[{name:'index.html',data:''}],assets=[],paths=new Map();let sequence=0;
  for(const item of parsed.querySelectorAll('img[src],video[src],audio[src],source[src]')){
   const src=item.getAttribute('src')||'';if(!src)continue;
   if(!src.startsWith('data:'))throw new Error('Не удалось включить медиа в автономную книгу: обнаружена внешняя или временная ссылка.');
   let path=paths.get(src);
   if(!path){
    const decoded=decodeDataUrl(src);sequence++;
    const type=decoded.mime.startsWith('image/')?'images':decoded.mime.startsWith('audio/')?'audio':decoded.mime.startsWith('video/')?'video':'media';
    path='media/'+type+'/'+String(sequence).padStart(4,'0')+'.'+extension(decoded.mime);
    paths.set(src,path);assets.push({name:path,data:decoded.bytes});
   }
   item.setAttribute('src',path);
  }
  parsed.querySelectorAll('button[onclick*="MPTimeCapsule"]').forEach(button=>{
   const note=parsed.createElement('span');note.className='offline-action';note.textContent=button.textContent+' · это действие доступно в приложении';button.replaceWith(note);
  });
  const standalone='<!doctype html>'+parsed.documentElement.outerHTML;
  files[0].data=standalone.replace('</style>',' .offline-action{display:inline-block;margin:8px;padding:8px 12px;border:1px solid #bd914d;border-radius:14px;color:#d9bd87;font:12px Arial,sans-serif}</style>');
  files.push(...assets,{name:'ПРОЧИТАЙТЕ.txt',data:title+'\n\nЭто автономная интерактивная семейная книга.\nРаспакуйте архив полностью и откройте index.html в современном браузере.\nИнтернет и приложение '+(window.MPI18n?.t('app.name')||'Мамчкин & Папчкин')+' для просмотра не требуются.\nФотографии, видео и аудио находятся в каталоге media.\nИсходные записи на устройстве не изменяются.\n'});
  const blob=zipStore(files);if(!blob.size)throw new Error('Не удалось создать ZIP-архив');return blob;
 }
};
})();