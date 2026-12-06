// MP_TELEGRAM_FILE_DELIVERY_V1
// Telegram Mini App exports books and VIP cards through the bot.
// Native Capacitor builds keep the existing local Android save/share flow.
(function(){
  const ENDPOINT='https://hfjfjmkvqdqmdkcdeoxj.supabase.co/functions/v1/telegram-bot';
  const original={saveBlob:window.MPPrinter?.saveBlob,saveHtml:window.MPPrinter?.saveHtml,shareBlob:window.MPPrinter?.shareBlob};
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
    if(typeof wa?.showConfirm==='function'){
      return await new Promise(resolve=>{try{wa.showConfirm(message,resolve)}catch(_){resolve(false)}});
    }
    return typeof window.confirm==='function'?window.confirm(message):false;
  };
  async function sendToBot(blob,fileName,mimeType){
    if(!(blob instanceof Blob)||!blob.size)throw new TypeError('Expected a non-empty export file');
    if(blob.size>20*1024*1024)throw new Error(language()?'The file is larger than the 20 MB Telegram export limit.':'Файл превышает лимит отправки 20 МБ.');
    const wa=window.Telegram?.WebApp;
    const initData=String(wa?.initData||'');
    if(!initData)throw new Error(language()?'Telegram launch data is missing. Close and reopen the Mini App from the bot.':'Нет данных запуска Telegram. Закройте приложение и откройте его снова через бота.');
    if(!await confirmTransfer(fileName))return {saved:false,shared:false,cancelled:true,method:'telegram-transfer-cancelled',name:fileName};
    const safeName=String(fileName||'family-book.html').replace(/[\\/:*?"<>|\r\n]+/g,'-').trim().slice(0,120)||'family-book.html';
    const file=new File([blob],safeName,{type:mimeType||blob.type||'application/octet-stream'});
    const form=new FormData();
    form.append('action','send_file');
    form.append('initData',initData);
    form.append('purpose',mimeType==='image/png'?'vip-card':'book');
    form.append('document',file,safeName);
    const response=await fetch(ENDPOINT,{method:'POST',body:form,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
    let payload={};try{payload=await response.json()}catch(_){}
    if(!response.ok||payload.ok!==true){
      if(response.status===401)throw new Error(language()?'Telegram authorization expired. Reopen the Mini App from the bot.':'Срок авторизации Telegram истёк. Повторно откройте приложение через бота.');
      if(response.status===413)throw new Error(language()?'The file is too large to send.':'Файл слишком большой для отправки.');
      throw new Error(language()?'The bot could not deliver the file. Make sure you have opened a chat with the bot and try again.':'Бот не смог доставить файл. Убедитесь, что вы открывали чат с ботом, и попробуйте ещё раз.');
    }
    return {saved:true,shared:true,delivered:true,method:'telegram-bot',name:safeName,messageId:payload.message_id||null};
  }
  if(!window.MPPrinter||!original.saveBlob||!original.saveHtml||!original.shareBlob)return;
  window.MPTelegramFileDelivery={sendToBot,isTelegram};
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
})();