// MP_TELEGRAM_FILE_DELIVERY_V2
// Telegram Mini App exports books and VIP cards through the bot.
// Consent is requested synchronously at the start of the user's tap,
// before any asynchronous book rendering or media conversion.
(function(){
  const ENDPOINT='https://hfjfjmkvqdqmdkcdeoxj.supabase.co/functions/v1/telegram-bot';
  const original={saveBlob:window.MPPrinter?.saveBlob,saveHtml:window.MPPrinter?.saveHtml,shareBlob:window.MPPrinter?.shareBlob};
  let approvedFileName='';
  const stage=(name,detail='')=>{
    try{window.dispatchEvent(new CustomEvent('mp-telegram-export-stage',{detail:{stage:name,detail:String(detail||'')}}))}catch(_){}
  };
  const isTelegram=()=>{
    try{
      const wa=window.Telegram?.WebApp;
      if(!wa||window.Capacitor?.isNativePlatform?.())return false;
      const p=String(wa.platform||'').toLowerCase();
      const launch=String(location.search||'')+'&'+String(location.hash||'');
      return (p&&p!=='unknown')||/(?:^|[?&#])tgWebApp(?:Platform|Version|Data)=/.test(launch);
    }catch(_){return false}
  };
  const language=()=>window.MPI18n?.getLanguage?.()==='en';
  const confirmTransfer=async(name)=>{
    const en=language();
    const message=en
      ? 'This file will be sent through Supabase to the Мамчкин & Папчкин Telegram bot and delivered to your Telegram chat. Supabase will not save a copy in Storage or the database, but the file is processed temporarily for forwarding. Telegram will receive and retain the document in your chat. Send it?'
      : 'Этот файл будет передан через Supabase боту «Мамчкин & Папчкин» и доставлен в ваш чат Telegram. Supabase не сохранит копию в Storage или базе данных, но временно обработает файл для пересылки. Telegram получит документ и будет хранить его в вашем чате. Отправить?';
    const wa=window.Telegram?.WebApp;
    stage('confirmation:requested',name);
    if(typeof wa?.showConfirm==='function'){
      const answer=await new Promise((resolve,reject)=>{
        let settled=false,timer;
        const finish=value=>{if(settled)return;settled=true;if(timer)clearTimeout(timer);resolve(!!value)};
        timer=setTimeout(()=>{if(settled)return;settled=true;reject(new Error(en?'Telegram did not respond to the confirmation dialog. Close and reopen the Mini App, then try again.':'Telegram не ответил на запрос подтверждения. Закройте и снова откройте приложение через бота, затем повторите попытку.'))},20000);
        try{wa.showConfirm(message,finish)}catch(error){clearTimeout(timer);reject(error)}
      });
      stage(answer?'confirmation:accepted':'confirmation:declined');
      return answer;
    }
    if(typeof window.confirm==='function'){
      const answer=window.confirm(message);
      stage(answer?'confirmation:accepted':'confirmation:declined');
      return answer;
    }
    throw new Error(en?'Telegram confirmation is unavailable. Reopen the Mini App from the bot.':'Подтверждение Telegram недоступно. Повторно откройте приложение через бота.');
  };
  async function confirmNextTransfer(fileName){
    if(!isTelegram())return true;
    const wa=window.Telegram?.WebApp;
    if(!String(wa?.initData||''))throw new Error(language()?'Telegram launch data is missing. Close and reopen the Mini App from the bot.':'Нет данных запуска Telegram. Закройте приложение и откройте его снова через бота.');
    approvedFileName='';
    const approved=await confirmTransfer(fileName);
    if(approved)approvedFileName=String(fileName||'');
    return approved;
  }
  async function sendToBot(blob,fileName,mimeType,purposeOverride){
    stage('file:validate',fileName);
    if(!(blob instanceof Blob)||!blob.size)throw new TypeError('Expected a non-empty export file');
    if(blob.size>20*1024*1024)throw new Error(language()?'The file is larger than the 20 MB Telegram export limit.':'Файл превышает лимит отправки 20 МБ.');
    const wa=window.Telegram?.WebApp;
    const initData=String(wa?.initData||'');
    if(!initData)throw new Error(language()?'Telegram launch data is missing. Close and reopen the Mini App from the bot.':'Нет данных запуска Telegram. Закройте приложение и откройте его снова через бота.');
    const safeName=String(fileName||'family-book.html').replace(/[\\/:*?"<>|\r\n]+/g,'-').trim().slice(0,120)||'family-book.html';
    if(approvedFileName===String(fileName||'')){approvedFileName='';stage('confirmation:preapproved',safeName)}
    else if(!await confirmTransfer(safeName))return {saved:false,shared:false,cancelled:true,method:'telegram-transfer-cancelled',name:safeName};
    const file=new File([blob],safeName,{type:mimeType||blob.type||'application/octet-stream'});
    const form=new FormData();
    form.append('action','send_file');
    form.append('initData',initData);
    form.append('purpose',purposeOverride||(mimeType==='image/png'?'vip-card':'book'));
    form.append('document',file,safeName);
    stage('upload:started',safeName+' · '+blob.size+' bytes');
    const controller=typeof AbortController==='function'?new AbortController():null;
    const timeout=controller?setTimeout(()=>controller.abort(),60000):null;
    let response;
    try{
      response=await fetch(ENDPOINT,{method:'POST',body:form,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',...(controller?{signal:controller.signal}:{})});
    }catch(error){
      if(error?.name==='AbortError')throw new Error(language()?'The file transfer timed out. Check your connection and try again.':'Отправка файла заняла слишком много времени. Проверьте соединение и повторите попытку.');
      throw error;
    }finally{if(timeout)clearTimeout(timeout)}
    let payload={};try{payload=await response.json()}catch(_){}
    if(!response.ok||payload.ok!==true){
      stage('upload:failed','HTTP '+response.status);
      if(response.status===401)throw new Error(language()?'Telegram authorization expired. Reopen the Mini App from the bot.':'Срок авторизации Telegram истёк. Повторно откройте приложение через бота.');
      if(response.status===413)throw new Error(language()?'The file is too large to send.':'Файл слишком большой для отправки.');
      throw new Error(language()?'The bot could not deliver the file. Make sure you have opened a chat with the bot and try again.':'Бот не смог доставить файл. Убедитесь, что вы открывали чат с ботом, и попробуйте ещё раз.');
    }
    stage('upload:delivered',payload.message_id||'');
    if(purposeOverride==='browser-book'&&typeof payload.download_url==='string')return {saved:false,delivered:true,method:'telegram-browser-link',name:safeName,messageId:payload.message_id||null,downloadUrl:payload.download_url,expiresIn:Number(payload.expires_in)||600};
    return {saved:true,shared:true,delivered:true,method:'telegram-bot',name:safeName,messageId:payload.message_id||null};
  }
  async function sendBookToSafari(blob,fileName){
    if(!isTelegram())throw new Error(language()?'Open this action from the Telegram Mini App.':'Откройте эту функцию из приложения Telegram.');
    const wa=window.Telegram?.WebApp;
    if(!String(wa?.initData||''))throw new Error(language()?'Telegram launch data is missing. Reopen the Mini App from the bot.':'Нет данных запуска Telegram. Повторно откройте приложение через бота.');
    const safeName=String(fileName||'Family-Book.html');
    if(!await confirmTransfer(safeName))return {cancelled:true,method:'telegram-transfer-cancelled'};
    approvedFileName=safeName;
    return sendToBot(blob,safeName,'text/html','browser-book');
  }
  if(!window.MPPrinter||!original.saveBlob||!original.saveHtml||!original.shareBlob){
    stage('bridge:unavailable','MPPrinter is missing one or more export methods');
    return;
  }
  function chooseVipShareTarget(){
    return new Promise(resolve=>{
      const en=language();
      const overlay=document.createElement('div');
      overlay.setAttribute('role','presentation');
      overlay.style.cssText='position:fixed;inset:0;z-index:2147483000;background:rgba(5,10,24,.78);display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box';
      const panel=document.createElement('div');
      panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
      panel.style.cssText='width:min(360px,100%);box-sizing:border-box;padding:22px;border:1px solid #c9a76a;border-radius:18px;background:#111b34;color:#f6ecd7;box-shadow:0 18px 60px rgba(0,0,0,.45);font-family:system-ui,sans-serif';
      const heading=document.createElement('h3');heading.textContent=en?'Share VIP pass':'Поделиться VIP-карточкой';heading.style.cssText='margin:0 0 8px;font-size:20px;color:#e6c98f';
      const note=document.createElement('p');note.textContent=en?'Choose where you want to share the PNG image.':'Выберите, куда отправить карточку в формате PNG.';note.style.cssText='margin:0 0 18px;line-height:1.45;font-size:14px;color:#e7dfd0';
      panel.append(heading,note);
      const finish=target=>{overlay.remove();resolve(target)};
      const makeButton=(label,target,accent)=>{const button=document.createElement('button');button.type='button';button.textContent=label;button.style.cssText='display:block;width:100%;margin:9px 0 0;padding:13px 16px;border:1px solid '+(accent?'#d8bd7d':'#64708a')+';border-radius:12px;background:'+(accent?'#d8bd7d':'#202c49')+';color:'+(accent?'#10182c':'#fff7e8')+';font-size:16px;font-weight:700';button.addEventListener('click',()=>finish(target));panel.appendChild(button)};
      makeButton('Telegram','telegram',true);
      makeButton('Instagram','instagram',true);
      const cancel=document.createElement('button');cancel.type='button';cancel.textContent=en?'Cancel':'Отмена';cancel.style.cssText='display:block;width:100%;margin:12px 0 0;padding:10px;border:0;background:transparent;color:#c9c3b8;font-size:14px';cancel.addEventListener('click',()=>finish(null));panel.appendChild(cancel);
      overlay.addEventListener('click',event=>{if(event.target===overlay)finish(null)});
      overlay.appendChild(panel);document.body.appendChild(overlay);
    });
  }
  try{
    const style=document.createElement('style');
    style.textContent='button[onclick^="MPVipUI.download("],button[onclick^="MPVipUI.downloadReward("]{display:none!important}';
    (document.head||document.documentElement).appendChild(style);
  }catch(_){}
  window.MPTelegramFileDelivery={sendToBot,isTelegram,confirmNextTransfer,sendBookToSafari,chooseVipShareTarget};
  window.MPPrinter.saveBlob=async function(blob,name,mime){
    if(isTelegram())return sendToBot(blob,name||'Family-Book.html',mime||blob?.type||'application/octet-stream');
    return original.saveBlob(blob,name,mime);
  };
  window.MPPrinter.saveHtml=async function(html,name){
    if(isTelegram()){
      const parsed=new DOMParser().parseFromString(String(html||''),'text/html');
      parsed.querySelectorAll('script').forEach(node=>node.remove());
      const complete='<!doctype html>\n'+parsed.documentElement.outerHTML;
      return sendToBot(new Blob([complete],{type:'text/html;charset=utf-8'}),name||'Family-Book.html','text/html');
    }
    return original.saveHtml(html,name);
  };
  window.MPPrinter.shareBlob=async function(blob,name,mime){
    if(!(blob instanceof Blob)||!blob.size)throw new TypeError('Expected a non-empty VIP image');
    const fileName=name||'VIP-card.png',fileType=mime||blob.type||'image/png';
    if(fileType!=='image/png')return original.shareBlob(blob,name,mime);
    const target=await window.MPTelegramFileDelivery.chooseVipShareTarget();
    if(!target)return {cancelled:true,method:'vip-share-cancelled'};
    if(isTelegram()){
      const result=await sendToBot(blob,fileName,fileType,'vip-card');
      if(target==='instagram'&&result?.delivered){
        try{window.alert(language()?'The PNG was sent to your private bot chat. Open it there, tap Share, and choose Instagram.':'PNG отправлен в ваш личный чат с ботом. Откройте карточку в чате, нажмите «Поделиться» и выберите Instagram.')}catch(_){}
      }
      return {...result,shareTarget:target};
    }
    const result=await original.shareBlob(blob,fileName,fileType);
    return {...(result||{}),shareTarget:target};
  };
  stage('bridge:ready');
})();
