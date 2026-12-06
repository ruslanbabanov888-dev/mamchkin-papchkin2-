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
  window.MPTelegramFileDelivery={sendToBot,isTelegram,confirmNextTransfer,sendBookToSafari};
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
    if(isTelegram())return sendToBot(blob,name||'VIP-card.png',mime||blob?.type||'application/octet-stream');
    return original.shareBlob(blob,name,mime);
  };
  stage('bridge:ready');
})();
