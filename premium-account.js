(function(){
  'use strict';
  const API='https://hfjfjmkvqdqmdkcdeoxj.supabase.co/functions/v1/telegram-bot';
  const native=()=>Boolean(window.Capacitor?.isNativePlatform?.());
  const telegram=()=>window.Telegram?.WebApp;
  const language=()=>window.MPI18n?.getLanguage?.()==='en'?'en':'ru';
  const words={
    ru:{title:'Premium и аккаунт',subscribe:'Оформить Premium — 199 Stars / 30 дней',cancel:'Отменить автопродление',subscribing:'Открываем оплату…',cancelled:'Автопродление отменено. Доступ сохранится до конца периода.',paymentError:'Не удалось открыть оплату. Попробуйте ещё раз.',notLinked:'Android пока не связан с Telegram-аккаунтом.',how:'Откройте личный чат с @mamchkin_papchkin_bot и отправьте команду /link. Бот пришлёт одноразовый код.',placeholder:'Код из Telegram',connect:'Связать с Telegram',working:'Проверяем Premium…',active:'Premium активен',admin:'Администратор — Premium навсегда',inactive:'Premium не активен',linked:'Устройство связано с Telegram.',expired:'Подписка не активна или срок истёк.',error:'Не удалось проверить Premium. Попробуйте позже.',storage:'Защищённое хранилище Android недоступно.',badCode:'Введите 16 символов кода из бота.',linkedOk:'Android успешно связан с Telegram.',linkError:'Код недействителен или срок его действия истёк.'},
    en:{title:'Premium & account',subscribe:'Get Premium — 199 Stars / 30 days',cancel:'Cancel auto-renewal',subscribing:'Opening payment…',cancelled:'Auto-renewal cancelled. Access remains until the end of the paid period.',paymentError:'Could not open payment. Please try again.',notLinked:'Android is not linked to a Telegram account yet.',how:'Open a private chat with @mamchkin_papchkin_bot and send /link. The bot will send a one-time code.',placeholder:'Telegram link code',connect:'Link with Telegram',working:'Checking Premium…',active:'Premium is active',admin:'Administrator — Premium forever',inactive:'Premium is not active',linked:'This device is linked to Telegram.',expired:'The subscription is inactive or expired.',error:'Could not check Premium. Please try again.',storage:'Android secure storage is unavailable.',badCode:'Enter the 16-character code from the bot.',linkedOk:'Android is now linked to Telegram.',linkError:'The code is invalid or has expired.'}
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
      +'<div id="mp-premium-actions" style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><button id="mp-premium-subscribe" class="b" onclick="MPPremiumAccount.subscribe()">'+t('subscribe')+'</button><button id="mp-premium-cancel" class="b" style="display:none" onclick="MPPremiumAccount.cancelSubscription()">'+t('cancel')+'</button></div>'
      +(android?'<p class="mu">'+t('how')+'</p><input id="mp-premium-code" inputmode="text" autocomplete="one-time-code" maxlength="16" placeholder="'+t('placeholder')+'" style="text-transform:uppercase"><button id="mp-premium-link-button" class="b" onclick="MPPremiumAccount.link()">'+t('connect')+'</button>':'')
      +'</section>';
  }
  const statusState={isPremium:false,isAdmin:false,telegramUserId:null,expiresAt:null,linked:false,checked:false,autoRenew:false};
  function updateActions(){const subscribe=document.getElementById('mp-premium-subscribe'),cancel=document.getElementById('mp-premium-cancel');if(subscribe)subscribe.style.display=statusState.isPremium||statusState.isAdmin?'none':'';if(cancel)cancel.style.display=statusState.isPremium&&statusState.autoRenew&&!statusState.isAdmin?'':'none';}
  function publish(result){statusState.isPremium=Boolean(result?.is_premium);statusState.isAdmin=Boolean(result?.is_admin);statusState.telegramUserId=result?.telegram_user_id??null;statusState.expiresAt=result?.premium_expires_at??null;statusState.linked=Boolean(result?.device_linked||result?.telegram_user_id);statusState.autoRenew=Boolean(result?.auto_renew);statusState.checked=true;updateActions();window.dispatchEvent(new CustomEvent('mp-premium-status',{detail:{...statusState}}));}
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
  function authForPayment(){if(native()){const storage=window.MPPremiumSecureStorage;return storage?.getToken?storage.getToken().then(saved=>{if(!saved?.linked||!saved.token)throw new Error('device_not_linked');return {token:saved.token,body:{action:'create_invoice'}};}):Promise.reject(new Error('secure_storage_unavailable'));}const initData=telegram()?.initData||'';if(!initData)return Promise.reject(new Error('telegram_session_missing'));return Promise.resolve({token:null,body:{action:'create_invoice',initData}});}
  async function subscribe(){const status=document.getElementById('mp-premium-status'),button=document.getElementById('mp-premium-subscribe');if(button)button.disabled=true;if(status)status.textContent=t('subscribing');try{const auth=await authForPayment();const result=await post(auth.body,auth.token);if(result.is_admin||result.is_premium){await refresh();return;}if(!result.invoice_url)throw new Error('invoice_missing');if(telegram()?.openInvoice){telegram().openInvoice(result.invoice_url,()=>refresh());return;}if(native()){const browser=window.Capacitor?.Plugins?.Browser;if(browser?.open){await browser.open({url:result.invoice_url});return;}window.location.href=result.invoice_url;return;}window.open(result.invoice_url,'_blank','noopener');}catch(error){if(status)status.textContent=error?.message==='device_not_linked'?t('notLinked')+' '+t('how'):t('paymentError');}finally{if(button)button.disabled=false;}}
  async function cancelSubscription(){const status=document.getElementById('mp-premium-status');const message=language()==='en'?'Cancel automatic renewal? Your Premium access will remain active until the paid period ends.':'Отменить автопродление? Premium останется активным до конца оплаченного периода.';if(typeof window.confirm==='function'&&!window.confirm(message))return;try{let token=null,body={action:'cancel_subscription'};if(native()){const saved=await window.MPPremiumSecureStorage?.getToken?.();if(!saved?.token)throw new Error('device_not_linked');token=saved.token;}else{body.initData=telegram()?.initData||'';if(!body.initData)throw new Error('telegram_session_missing');}const result=await post(body,token);if(status)status.textContent=result.message||t('cancelled');await refresh();}catch(_){if(status)status.textContent=t('paymentError');}}
  async function requireAccess(){
    await refresh();
    if(statusState.isPremium)return true;
    const message=language()==='en'
      ? (statusState.checked?'This feature requires an active Premium subscription.':'Premium status could not be verified. Check your connection and try again.')
      : (statusState.checked?'Для этой функции нужна активная подписка Premium.':'Не удалось проверить Premium. Проверьте соединение и попробуйте снова.');
    try{if(typeof window.Telegram?.WebApp?.showAlert==='function')window.Telegram.WebApp.showAlert(message);else window.alert(message)}catch(_){}
    return false;
  }
  window.MPPremiumAccount={settingsHtml,refresh,link,subscribe,cancelSubscription,requireAccess,status:statusState};
  window.addEventListener('focus',()=>{if(document.getElementById('mp-premium-account'))refresh();});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&document.getElementById('mp-premium-account'))refresh();});
})();
