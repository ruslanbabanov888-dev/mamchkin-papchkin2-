(function(){
  'use strict';
  const API='https://hfjfjmkvqdqmdkcdeoxj.supabase.co/functions/v1/telegram-bot';
  const native=()=>Boolean(window.Capacitor?.isNativePlatform?.());
  const telegram=()=>window.Telegram?.WebApp;
  const language=()=>window.MPI18n?.getLanguage?.()==='en'?'en':'ru';
  const words={
    ru:{title:'Premium и аккаунт',notLinked:'Android пока не связан с Telegram-аккаунтом.',how:'Откройте личный чат с @mamchkin_papchkin_bot и отправьте команду /link. Бот пришлёт одноразовый код.',placeholder:'Код из Telegram',connect:'Связать с Telegram',working:'Проверяем Premium…',active:'Premium активен',admin:'Администратор — Premium навсегда',inactive:'Premium не активен',linked:'Устройство связано с Telegram.',expired:'Подписка не активна или срок истёк.',error:'Не удалось проверить Premium. Попробуйте позже.',storage:'Защищённое хранилище Android недоступно.',badCode:'Введите 16 символов кода из бота.',linkedOk:'Android успешно связан с Telegram.',linkError:'Код недействителен или срок его действия истёк.'},
    en:{title:'Premium & account',notLinked:'Android is not linked to a Telegram account yet.',how:'Open a private chat with @mamchkin_papchkin_bot and send /link. The bot will send a one-time code.',placeholder:'Telegram link code',connect:'Link with Telegram',working:'Checking Premium…',active:'Premium is active',admin:'Administrator — Premium forever',inactive:'Premium is not active',linked:'This device is linked to Telegram.',expired:'The subscription is inactive or expired.',error:'Could not check Premium. Please try again.',storage:'Android secure storage is unavailable.',badCode:'Enter the 16-character code from the bot.',linkedOk:'Android is now linked to Telegram.',linkError:'The code is invalid or has expired.'}
  };
  const t=key=>words[language()][key]||key;
  async function post(body,token){
    const headers={'content-type':'application/json'};
    if(token)headers.authorization='Bearer '+token;
    const response=await fetch(API,{method:'POST',headers,body:JSON.stringify(body)});
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(result.error||'request_failed');
    return result;
  }
  function settingsHtml(){
    if(!native()&&!telegram())return '';
    const android=native();
    return '<section class="card" id="mp-premium-account" style="margin:14px 0;padding:14px;border:1px solid rgba(205,164,94,.35);border-radius:14px">'
      +'<h2>'+t('title')+'</h2><p class="mu" id="mp-premium-status">'+t('working')+'</p>'
      +(android?'<p class="mu">'+t('how')+'</p><input id="mp-premium-code" inputmode="text" autocomplete="one-time-code" maxlength="16" placeholder="'+t('placeholder')+'" style="text-transform:uppercase"><button id="mp-premium-link-button" class="b" onclick="MPPremiumAccount.link()">'+t('connect')+'</button>':'')
      +'</section>';
  }
  const statusState={isPremium:false,isAdmin:false,telegramUserId:null,expiresAt:null,linked:false,checked:false};
  function publish(result){statusState.isPremium=Boolean(result?.is_premium);statusState.isAdmin=Boolean(result?.is_admin);statusState.telegramUserId=result?.telegram_user_id??null;statusState.expiresAt=result?.premium_expires_at??null;statusState.linked=Boolean(result?.device_linked||result?.telegram_user_id);statusState.checked=true;window.dispatchEvent(new CustomEvent('mp-premium-status',{detail:{...statusState}}));}
  async function refresh(){
    const status=document.getElementById('mp-premium-status');
    if(status)status.textContent=t('working');
    try{
      let result;
      if(native()){
        const storage=window.MPPremiumSecureStorage;
        if(!storage?.getToken){publish(null);if(status)status.textContent=t('storage');return;}
        const saved=await storage.getToken();
        if(!saved?.linked||!saved.token){publish(null);if(status)status.textContent=t('notLinked');return;}
        result=await post({action:'premium_status'},saved.token);
      }else{
        const initData=telegram()?.initData||'';
        if(!initData){publish(null);if(status)status.textContent=t('error');return;}
        result=await post({action:'premium_status',initData});
      }
      publish(result);
      if(status)status.textContent=result.is_admin?t('admin'):result.is_premium?t('active'):native()?t('linked')+' '+t('inactive'):t('inactive');
    }catch(_){publish(null);if(status)status.textContent=t('error');}
  }
  let linkInFlight=false;
  async function link(){
    if(linkInFlight)return;
    const status=document.getElementById('mp-premium-status');
    const field=document.getElementById('mp-premium-code');
    const button=document.getElementById('mp-premium-link-button');
    const code=String(field?.value||'').trim().toUpperCase();
    if(!/^[A-F0-9]{16}$/.test(code)){if(status)status.textContent=t('badCode');return;}
    const storage=window.MPPremiumSecureStorage;
    if(!storage?.setToken){if(status)status.textContent=t('storage');return;}
    linkInFlight=true;
    if(button)button.disabled=true;
    if(field)field.disabled=true;
    if(status)status.textContent=t('working');
    try{
      const result=await post({action:'claim_link',code,device_label:'Android'});
      if(!result.device_token)throw new Error('missing_device_token');
      await storage.setToken(result.device_token);
      if(field)field.value='';
      if(status)status.textContent=t('linkedOk');
      await refresh();
    }catch(_){if(status)status.textContent=t('linkError');}
    finally{
      linkInFlight=false;
      if(button)button.disabled=false;
      if(field)field.disabled=false;
    }
  }
  async function requireAccess(){
    await refresh();
    if(statusState.isPremium)return true;
    const message=language()==='en'
      ? (statusState.checked?'This feature requires an active Premium subscription.':'Premium status could not be verified. Check your connection and try again.')
      : (statusState.checked?'Для этой функции нужна активная подписка Premium.':'Не удалось проверить Premium. Проверьте соединение и попробуйте снова.');
    try{if(typeof window.Telegram?.WebApp?.showAlert==='function')window.Telegram.WebApp.showAlert(message);else window.alert(message)}catch(_){}
    return false;
  }
  window.MPPremiumAccount={settingsHtml,refresh,link,requireAccess,status:statusState};
})();
