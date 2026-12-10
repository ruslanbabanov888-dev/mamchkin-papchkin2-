import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const BOT_TOKEN=Deno.env.get("TELEGRAM_BOT_TOKEN")??"";
const WEBHOOK_SECRET=Deno.env.get("TELEGRAM_WEBHOOK_SECRET")??"";
const FUNCTION_URL="https://hfjfjmkvqdqmdkcdeoxj.supabase.co/functions/v1/telegram-bot";
const WEB_APP_URL="https://ruslanbabanov888-dev.github.io/mamchkin-papchkin2-";
const WEB_APP_ORIGIN="https://ruslanbabanov888-dev.github.io";
const MAX_FILE_BYTES=20*1024*1024;
const PREMIUM_STARS_PRICE=99;
const LEGACY_PREMIUM_STARS_PRICE=199;
const PREMIUM_PERIOD_SECONDS=2592000;
const json=(body:unknown,status=200,origin="")=>{
 const headers:Record<string,string>={"content-type":"application/json; charset=utf-8","cache-control":"no-store"};
 if(origin===WEB_APP_ORIGIN){headers["access-control-allow-origin"]=WEB_APP_ORIGIN;headers["access-control-allow-methods"]="POST, OPTIONS";headers["access-control-allow-headers"]="content-type";headers["vary"]="Origin";}
 return new Response(JSON.stringify(body),{status,headers});
};
function safeEqual(a:string,b:string):boolean{const aa=new TextEncoder().encode(a),bb=new TextEncoder().encode(b);if(aa.length!==bb.length)return false;let diff=0;for(let i=0;i<aa.length;i++)diff|=aa[i]^bb[i];return diff===0;}
async function hmacSha256(keyBytes:Uint8Array,value:string):Promise<Uint8Array>{const key=await crypto.subtle.importKey("raw",keyBytes,{name:"HMAC",hash:"SHA-256"},false,["sign"]);return new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(value)));}
function hex(bytes:Uint8Array):string{return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");}
async function verifyTelegramInitData(initData:string):Promise<{id:number}|null>{
 if(!BOT_TOKEN||!initData||initData.length>8192)return null;
 const params=new URLSearchParams(initData),suppliedHash=params.get("hash")??"",authDate=Number(params.get("auth_date")??0),now=Math.floor(Date.now()/1000);
 if(!suppliedHash||!Number.isInteger(authDate)||authDate<=0||authDate>now+60||now-authDate>86400)return null;
 const entries=Array.from(params.entries()).filter(([key])=>key!=="hash").sort(([a],[b])=>a.localeCompare(b));
 const checkString=entries.map(([key,value])=>key+"="+value).join("\n");
 const secret=await hmacSha256(new TextEncoder().encode("WebAppData"),BOT_TOKEN);
 const calculated=hex(await hmacSha256(secret,checkString));
 if(!safeEqual(calculated,suppliedHash))return null;
 try{const user=JSON.parse(params.get("user")??"null");return user&&Number.isSafeInteger(Number(user.id))&&Number(user.id)>0?{id:Number(user.id)}:null;}catch{return null;}
}
async function telegram(method:string,payload:Record<string,unknown>){const response=await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});const result=await response.json();if(!response.ok||!result.ok)throw new Error("Telegram API request failed: "+method);return result;}
async function registerBotCommands(){if(!BOT_TOKEN||!WEBHOOK_SECRET)return;try{await telegram("setMyCommands",{commands:[{command:"start",description:"Открыть главное меню"},{command:"help",description:"Помощь по боту"},{command:"about",description:"О проекте"},{command:"language",description:"Выбрать язык"},{command:"privacy",description:"Конфиденциальность"},{command:"link",description:"Привязать Android-устройство"},{command:"terms",description:"Условия Premium"},{command:"paysupport",description:"Поддержка платежей"},{command:"premium",description:"Оформить Premium"},{command:"cancelpremium",description:"Отменить автопродление"}]});await telegram("setChatMenuButton",{menu_button:{type:"web_app",text:"Играть",web_app:{url:WEB_APP_URL}}});await telegram("setWebhook",{url:FUNCTION_URL,secret_token:WEBHOOK_SECRET,allowed_updates:["message","edited_message","callback_query","pre_checkout_query"],drop_pending_updates:false});}catch(error){console.error("Telegram menu and webhook registration failed",error);}}
await registerBotCommands();
function commandOf(text:string):string{const first=text.trim().split(/\s+/,1)[0]??"";return first.split("@",1)[0].toLowerCase();}
function mainMenuKeyboard():Record<string,unknown>{return {inline_keyboard:[
 [{text:"🎮 Играть",web_app:{url:WEB_APP_URL}},{text:"📲 Скачать APK",url:"https://ruslanbabanov888-dev.github.io/mamchkin-papchkin2-/android.html"}],
 [{text:"👑 Premium",callback_data:"menu:premium"},{text:"📱 Привязать Android",callback_data:"menu:link"}],
 [{text:"📖 Мои заметки",web_app:{url:WEB_APP_URL}},{text:"❔ Помощь",callback_data:"menu:help"}],
 [{text:"🔒 Конфиденциальность",callback_data:"menu:privacy"}]
]};}
function backMenuKeyboard():Record<string,unknown>{return {inline_keyboard:[[{text:"⬅️ Главное меню",callback_data:"menu:home"},{text:"🎮 Играть",web_app:{url:WEB_APP_URL}}]]};}
function premiumKeyboard(invoiceUrl?:string,cancellable=false):Record<string,unknown>{return {inline_keyboard:[...(invoiceUrl?[[{text:"⭐ Подписаться — 99 Stars / 30 дней",url:invoiceUrl}]]:[]),...(cancellable?[[{text:"Отменить автопродление",callback_data:"menu:cancel_premium"}]]:[]),[{text:"Условия и поддержка",callback_data:"menu:terms"}],[{text:"⬅️ Главное меню",callback_data:"menu:home"}]]};}
async function sendLinkInstructions(chatId:number,userId:number):Promise<void>{
 const code=await issueLinkCode(userId);
 await telegram("sendMessage",{chat_id:chatId,text:"Привязка Android 📱\n\n1. Откройте Мамчкин & Папчкин на Android.\n2. Перейдите в Настройки → Premium → Связать с Telegram.\n3. Введите одноразовый код:\n\n"+code+"\n\nКод действует 10 минут и используется один раз. Не отправляйте его другим людям.",reply_markup:backMenuKeyboard()});
}
async function handleMenuCallback(callback:Record<string,any>):Promise<void>{
 const data=String(callback.data??""),chatId=Number(callback.message?.chat?.id??0),messageId=Number(callback.message?.message_id??0),userId=Number(callback.from?.id??0);
 if(!chatId||!messageId||callback.message?.chat?.type!=="private"){await telegram("answerCallbackQuery",{callback_query_id:callback.id,text:"Откройте личный чат с ботом.",show_alert:true});return;}
 await telegram("answerCallbackQuery",{callback_query_id:callback.id});
 if(data==="menu:link"){try{await sendLinkInstructions(chatId,userId);}catch(error){const msg=error instanceof Error&&error.message==="link_code_rate_limited"?"Подождите 30 секунд и запросите новый код.":"Не удалось создать код привязки. Попробуйте позже.";await telegram("sendMessage",{chat_id:chatId,text:msg,reply_markup:backMenuKeyboard()});}return;}
 if(data==="menu:premium"){
  if(isAdmin(userId)){await telegram("editMessageText",{chat_id:chatId,message_id:messageId,text:"👑 Premium активен навсегда. Администраторский аккаунт не оплачивает подписку.",reply_markup:premiumKeyboard()});return;}
  try{const current=await entitlementForUser(userId);if(current.is_premium){await telegram("editMessageText",{chat_id:chatId,message_id:messageId,text:"👑 Premium активен до "+new Date(String(current.premium_expires_at)).toLocaleDateString("ru-RU")+". Автопродление: "+(current.auto_renew?"включено":"отключено"),reply_markup:premiumKeyboard(undefined,Boolean(current.auto_renew))});return;}const invoice=await createPremiumInvoiceLink(userId);await telegram("editMessageText",{chat_id:chatId,message_id:messageId,text:"👑 MAMCHKIN & PAPCHKIN PREMIUM\\n\\n99 Telegram Stars за 30 дней. Подписка продлевается автоматически каждые 30 дней, пока вы её не отмените. Доступ откроется после подтверждения платежа Telegram.",reply_markup:premiumKeyboard(invoice)});}catch(error){console.error("Premium invoice creation failed",error);await telegram("editMessageText",{chat_id:chatId,message_id:messageId,text:"Не удалось создать счёт. Попробуйте ещё раз позже.",reply_markup:backMenuKeyboard()});}return;
 }
 if(data==="menu:cancel_premium"){
  try{const result=await cancelTelegramSubscription(userId);await telegram("editMessageText",{chat_id:chatId,message_id:messageId,text:result.text,reply_markup:premiumKeyboard(undefined,false)});}catch(error){console.error("Premium cancellation failed",error);await telegram("sendMessage",{chat_id:chatId,text:"Не удалось отменить автопродление. Напишите в поддержку через /paysupport.",reply_markup:backMenuKeyboard()});}return;
 }
 if(data==="menu:terms"){await telegram("editMessageText",{chat_id:chatId,message_id:messageId,text:"Условия Premium: 99 Telegram Stars за 30 дней, автоматическое продление каждые 30 дней до отмены. Отмена отключает следующие списания, но уже оплаченный доступ сохраняется до даты окончания. Поддержка платежей: /paysupport. Полные условия: /terms.",reply_markup:backMenuKeyboard()});return;}
 const pages:Record<string,{text:string;markup:Record<string,unknown>}> = {
 "menu:home":{text:"МАМЧКИН & ПАПЧКИН ❤️\n\nСемейная игра. Общие воспоминания. Ваша история.\n\nВыберите нужный раздел:",markup:mainMenuKeyboard()},
 "menu:premium":{text:"👑 PREMIUM\n\nПроверить доступ Premium и управлять подпиской можно в приложении: Настройки → Premium. Администраторский доступ проверяется автоматически после привязки Telegram-аккаунта.",markup:backMenuKeyboard()},
 "menu:help":{text:"❔ ПОМОЩЬ\n\n«Играть» открывает приложение. «Скачать APK» ведёт к инструкции для Android. «Привязать Android» связывает приложение с вашим Telegram-аккаунтом. Заметки открываются внутри приложения.",markup:backMenuKeyboard()},
 "menu:privacy":{text:"🔒 КОНФИДЕНЦИАЛЬНОСТЬ\n\nЛичные материалы по умолчанию хранятся на устройстве. Передача выбранных книг и VIP-карточек в Telegram происходит только после подтверждения. Отдельный облачный архив личных материалов не создаётся.",markup:backMenuKeyboard()}
 };
 const page=pages[data];if(page)await telegram("editMessageText",{chat_id:chatId,message_id:messageId,text:page.text,reply_markup:page.markup});
}

const DOWNLOAD_TTL_SECONDS=10*60;
function base64Url(value:string):string{
 const bytes=new TextEncoder().encode(value);let binary="";
 for(const byte of bytes)binary+=String.fromCharCode(byte);
 return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
}
function fromBase64Url(value:string):string{
 const normalized=value.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-value.length%4)%4);
 const binary=atob(normalized);const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
 return new TextDecoder().decode(bytes);
}
async function createDownloadToken(fileId:string,name:string,userId:number):Promise<string>{
 const payload=base64Url(JSON.stringify({fileId,name,userId,exp:Math.floor(Date.now()/1000)+DOWNLOAD_TTL_SECONDS}));
 const signatureBytes=await hmacSha256(new TextEncoder().encode(BOT_TOKEN),payload);
 const signature=base64Url(Array.from(signatureBytes,b=>String.fromCharCode(b)).join(""));
 return payload+"."+signature;
}
async function readDownloadToken(token:string):Promise<{fileId:string,name:string,userId:number}|null>{
 try{
  const parts=token.split(".");if(parts.length!==2)return null;
  const bytes=await hmacSha256(new TextEncoder().encode(BOT_TOKEN),parts[0]);
  const expected=base64Url(Array.from(bytes,b=>String.fromCharCode(b)).join(""));
  if(!safeEqual(expected,parts[1]))return null;
  const data=JSON.parse(fromBase64Url(parts[0]));const now=Math.floor(Date.now()/1000);
  if(typeof data.fileId!=="string"||!data.fileId||data.fileId.length>512||
     typeof data.name!=="string"||!data.name.toLowerCase().endsWith(".html")||
     !Number.isSafeInteger(data.userId)||data.userId<=0||
     !Number.isInteger(data.exp)||data.exp<now||data.exp>now+DOWNLOAD_TTL_SECONDS+60)return null;
  return {fileId:data.fileId,name:data.name,userId:data.userId};
 }catch{return null;}
}
async function serveBrowserDownload(token:string):Promise<Response>{
 const data=await readDownloadToken(token);
 if(!data)return new Response("This download link has expired or is invalid.",{status:410,headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store"}});
 try{
  const file=await telegram("getFile",{file_id:data.fileId});const path=file.result?.file_path;
  if(typeof path!=="string"||!path||path.includes(".."))throw new Error("Telegram file path unavailable");
  const source=await fetch("https://api.telegram.org/file/bot"+BOT_TOKEN+"/"+path);
  if(!source.ok||!source.body)throw new Error("Telegram file download failed");
  const filename=encodeURIComponent(data.name).replace(/['()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase());
  return new Response(source.body,{status:200,headers:{"content-type":"text/html; charset=utf-8","content-disposition":"attachment; filename*=UTF-8''"+filename,"cache-control":"no-store, max-age=0","x-content-type-options":"nosniff"}});
 }catch(error){console.error("Browser book download failed",error);return new Response("The book could not be downloaded. Return to the app and request a new link.",{status:502,headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store"}});}
}

const SUPABASE_URL=Deno.env.get("SUPABASE_URL")??"https://hfjfjmkvqdqmdkcdeoxj.supabase.co";
const SERVICE_ROLE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
const ADMIN_TELEGRAM_IDS=new Set((Deno.env.get("PREMIUM_ADMIN_TELEGRAM_IDS")??"").split(",").map(v=>v.trim()).filter(v=>/^\d{1,20}$/.test(v)));
const LINK_CODE_TTL_SECONDS=10*60;
const DEVICE_TOKEN_TTL_SECONDS=365*24*60*60;
const APP_ORIGINS=new Set([WEB_APP_ORIGIN,"https://localhost","http://localhost","capacitor://localhost","ionic://localhost"]);
function corsHeaders(origin:string):Record<string,string>{
 const headers:Record<string,string>={"content-type":"application/json; charset=utf-8","cache-control":"no-store"};
 if(APP_ORIGINS.has(origin)){headers["access-control-allow-origin"]=origin;headers["access-control-allow-methods"]="POST, OPTIONS";headers["access-control-allow-headers"]="content-type, authorization";headers["vary"]="Origin";}
 return headers;
}
function apiJson(body:unknown,status=200,origin=""){return new Response(JSON.stringify(body),{status,headers:corsHeaders(origin)});}
async function sha256Hex(value:string):Promise<string>{return hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))));}
function randomHex(bytes=16):string{const data=crypto.getRandomValues(new Uint8Array(bytes));return hex(data);}
function randomBearer(bytes=32):string{
 const data=crypto.getRandomValues(new Uint8Array(bytes));let binary="";
 for(const byte of data)binary+=String.fromCharCode(byte);
 return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
}
async function dbRpc(name:string,args:Record<string,unknown>):Promise<any>{
 if(!SERVICE_ROLE_KEY)throw new Error("Supabase service role is not configured");
 const response=await fetch(SUPABASE_URL+"/rest/v1/rpc/"+name,{method:"POST",headers:{"apikey":SERVICE_ROLE_KEY,"authorization":"Bearer "+SERVICE_ROLE_KEY,"content-type":"application/json"},body:JSON.stringify(args)});
 if(!response.ok)throw new Error("Database RPC failed: "+name);
 // PostgreSQL functions that return void are answered by PostgREST with 204 No Content.
 // Treat an empty successful response as null instead of trying to parse it as JSON.
 const responseText=await response.text();
 if(!responseText.trim())return null;
 try{return JSON.parse(responseText);}catch{throw new Error("Database RPC returned invalid JSON: "+name);}
}
async function dbSelect(path:string):Promise<any[]>{
 if(!SERVICE_ROLE_KEY)throw new Error("Supabase service role is not configured");
 const response=await fetch(SUPABASE_URL+"/rest/v1/"+path,{headers:{"apikey":SERVICE_ROLE_KEY,"authorization":"Bearer "+SERVICE_ROLE_KEY}});
 if(!response.ok)throw new Error("Database query failed");
 return await response.json();
}
function isAdmin(userId:number):boolean{return ADMIN_TELEGRAM_IDS.has(String(userId));}
function makePaymentPayload(userId:number,nonce=randomHex(12)):Promise<string>{return (async()=>{const body=`mp2-premium-v1:${userId}:${nonce}`;const signature=hex(await hmacSha256(new TextEncoder().encode(BOT_TOKEN),body));return `mp2p1.${userId}.${nonce}.${signature}`;})();}
async function verifyPaymentPayload(payload:string,userId:number):Promise<boolean>{const match=payload.match(/^mp2p1\.(\d{1,20})\.([a-f0-9]{24})\.([a-f0-9]{64})$/);if(!match||Number(match[1])!==userId)return false;const body=`mp2-premium-v1:${match[1]}:${match[2]}`;const expected=hex(await hmacSha256(new TextEncoder().encode(BOT_TOKEN),body));return safeEqual(expected,match[3]);}
async function createPremiumInvoiceLink(userId:number):Promise<string>{const payload=await makePaymentPayload(userId);const result=await telegram("createInvoiceLink",{title:"Mamchkin & Papchkin Premium",description:"All expansion decks and family-book export for 30 days. Auto-renews every 30 days until cancelled.",payload,provider_token:"",currency:"XTR",prices:[{label:"Premium — 30 days",amount:PREMIUM_STARS_PRICE}],subscription_period:PREMIUM_PERIOD_SECONDS});if(typeof result.result!=="string"||!result.result.startsWith("https://t.me/"))throw new Error("telegram_invoice_link_missing");return result.result;}
async function cancelTelegramSubscription(userId:number):Promise<{text:string}>{const rows=await dbSelect("premium_entitlements?telegram_user_id=eq."+encodeURIComponent(String(userId))+"&select=status,expires_at,subscription_charge_id,auto_renew&limit=1");const row=rows[0];if(!row||row.status!=="active"||!row.subscription_charge_id||!row.auto_renew)throw new Error("no_active_renewal");await telegram("editUserStarSubscription",{user_id:userId,telegram_payment_charge_id:row.subscription_charge_id,is_canceled:true});await dbRpc("mark_telegram_stars_subscription_cancelled",{p_telegram_user_id:userId,p_charge_id:row.subscription_charge_id});return {text:"Автопродление отменено. Premium останется активным до "+new Date(String(row.expires_at)).toLocaleDateString("ru-RU")+". Повторных списаний не будет."};}
async function answerPreCheckout(query:Record<string,any>):Promise<void>{const userId=Number(query.from?.id??0),payload=String(query.invoice_payload??"");let ok=false;if(userId>0&&query.currency==="XTR"&&[PREMIUM_STARS_PRICE,LEGACY_PREMIUM_STARS_PRICE].includes(Number(query.total_amount)))ok=await verifyPaymentPayload(payload,userId);await telegram("answerPreCheckoutQuery",{pre_checkout_query_id:query.id,ok,...(ok?{}:{error_message:"Счёт недействителен. Закройте его и создайте новый в меню Premium."})});}
async function recordSuccessfulPayment(message:Record<string,any>):Promise<boolean>{const payment=message.successful_payment,userId=Number(message.from?.id??message.chat?.id??0),expires=Number(payment?.subscription_expiration_date??0),charge=String(payment?.telegram_payment_charge_id??""),payload=String(payment?.invoice_payload??"");if(!userId||Number(message.chat?.id)!==userId||payment?.currency!=="XTR"||![PREMIUM_STARS_PRICE,LEGACY_PREMIUM_STARS_PRICE].includes(Number(payment.total_amount))||!payment.is_recurring||!Number.isInteger(expires)||expires<=Math.floor(Date.now()/1000)||expires>Math.floor(Date.now()/1000)+35*86400||!charge||!await verifyPaymentPayload(payload,userId))throw new Error("invalid_telegram_premium_payment");return await dbRpc("record_telegram_stars_payment",{p_charge_id:charge,p_telegram_user_id:userId,p_invoice_payload:payload,p_total_amount:Number(payment.total_amount),p_is_recurring:Boolean(payment.is_recurring),p_is_first_recurring:Boolean(payment.is_first_recurring),p_expires_at:new Date(expires*1000).toISOString()})===true;}
async function issueLinkCode(userId:number):Promise<string>{
 const code=randomHex(8).toUpperCase();
 const created=await dbRpc("create_telegram_link_code",{p_code_hash:await sha256Hex(code),p_telegram_user_id:userId,p_expires_at:new Date(Date.now()+LINK_CODE_TTL_SECONDS*1000).toISOString()});
 if(created!==true)throw new Error("link_code_rate_limited");
 return code;
}
async function claimLinkCode(code:string,deviceLabel:string):Promise<{token:string;userId:number;expiresAt:string}>{
 const normalized=code.trim().toUpperCase();
 if(!/^[A-F0-9]{16}$/.test(normalized))throw new Error("invalid_link_code");
 const userId=await dbRpc("consume_telegram_link_code",{p_code_hash:await sha256Hex(normalized)});
 if(!Number.isSafeInteger(Number(userId))||Number(userId)<=0)throw new Error("invalid_or_expired_link_code");
 const token=randomBearer(),expiresAt=new Date(Date.now()+DEVICE_TOKEN_TTL_SECONDS*1000).toISOString();
 await dbRpc("create_linked_device",{p_token_hash:await sha256Hex(token),p_telegram_user_id:Number(userId),p_device_label:deviceLabel.slice(0,64)||"Android",p_expires_at:expiresAt});
 return {token,userId:Number(userId),expiresAt};
}
async function entitlementForUser(userId:number):Promise<Record<string,unknown>>{
 if(isAdmin(userId))return {telegram_user_id:userId,is_premium:true,is_admin:true,premium_expires_at:null,source:"admin"};
 const rows=await dbSelect("premium_entitlements?telegram_user_id=eq."+encodeURIComponent(String(userId))+"&select=status,expires_at,source,auto_renew&limit=1");
 const row=rows[0];
 const active=Boolean(row&&row.status==="active"&&(!row.expires_at||Date.parse(row.expires_at)>Date.now()));
 return {telegram_user_id:userId,is_premium:active,is_admin:false,premium_expires_at:row?.expires_at??null,source:row?.source??null,auto_renew:row?.auto_renew??false};
}
async function entitlementForDevice(token:string):Promise<Record<string,unknown>>{
 if(!token||token.length>256)throw new Error("invalid_device_token");
 const rows=await dbRpc("get_device_entitlement",{p_token_hash:await sha256Hex(token)});
 const row=Array.isArray(rows)?rows[0]:rows;
 if(!row||!row.telegram_user_id)throw new Error("device_not_linked");
 const base=await entitlementForUser(Number(row.telegram_user_id));
 return {...base,device_linked:true,device_premium:Boolean(base.is_premium)};
}
async function handlePremiumApi(req:Request,origin:string):Promise<Response>{
 if(origin&&!APP_ORIGINS.has(origin))return apiJson({error:"origin_not_allowed"},403,origin);
 let body:Record<string,unknown>;try{body=await req.json();}catch{return apiJson({error:"invalid_json"},400,origin);}
 if(body.action==="claim_link"){
  const code=typeof body.code==="string"?body.code:"";
  const label=typeof body.device_label==="string"?body.device_label:"Android";
  try{const linked=await claimLinkCode(code,label);return apiJson({ok:true,device_token:linked.token,telegram_user_id:linked.userId,expires_at:linked.expiresAt},200,origin);}
  catch(error){const message=error instanceof Error?error.message:"link_failed";return apiJson({error:message==="link_code_rate_limited"?"please_wait_before_requesting_another_code":message},message==="link_code_rate_limited"?429:400,origin);}
 }
 if(body.action==="create_invoice"||body.action==="cancel_subscription"){
  const auth=req.headers.get("authorization")??"",bearer=auth.startsWith("Bearer ")?auth.slice(7):"";let userId=0;
  if(bearer){try{const rows=await dbRpc("get_device_entitlement",{p_token_hash:await sha256Hex(bearer)});const row=Array.isArray(rows)?rows[0]:rows;if(!row?.telegram_user_id)return apiJson({error:"device_not_linked"},401,origin);userId=Number(row.telegram_user_id);}catch{return apiJson({error:"device_not_linked"},401,origin);}}
  else{const initData=typeof body.initData==="string"?body.initData:"",user=await verifyTelegramInitData(initData);if(!user)return apiJson({error:"unauthorized"},401,origin);userId=user.id;}
  if(isAdmin(userId))return apiJson({ok:true,is_admin:true,is_premium:true},200,origin);
  if(body.action==="create_invoice"){
   try{const current=await entitlementForUser(userId);if(current.is_premium)return apiJson({ok:true,is_premium:true,premium_expires_at:current.premium_expires_at},200,origin);const invoice_url=await createPremiumInvoiceLink(userId);return apiJson({ok:true,invoice_url,price:PREMIUM_STARS_PRICE,period_seconds:PREMIUM_PERIOD_SECONDS},200,origin);}catch{return apiJson({error:"invoice_creation_failed"},502,origin);}
  }
  try{const result=await cancelTelegramSubscription(userId);return apiJson({ok:true,message:result.text},200,origin);}catch{return apiJson({error:"subscription_cancellation_failed"},400,origin);}
 }
 if(body.action==="premium_status"){
  const auth=req.headers.get("authorization")??"";
  const bearer=auth.startsWith("Bearer ")?auth.slice(7):"";
  try{
   if(bearer)return apiJson({ok:true,...await entitlementForDevice(bearer)},200,origin);
   const initData=typeof body.initData==="string"?body.initData:"";
   const user=await verifyTelegramInitData(initData);
   if(!user)return apiJson({error:"unauthorized"},401,origin);
   return apiJson({ok:true,...await entitlementForUser(user.id)},200,origin);
  }catch{return apiJson({error:"premium_status_unavailable"},503,origin);}
 }
 return apiJson({error:"unknown_action"},400,origin);
}

async function sendUserFile(req:Request):Promise<Response>{
 const origin=req.headers.get("origin")??"";
 if(origin!==WEB_APP_ORIGIN)return json({error:"origin_not_allowed"},403);
 const length=Number(req.headers.get("content-length")??0);
 if(length&&length>MAX_FILE_BYTES+128*1024)return json({error:"file_too_large"},413,origin);
 let form:FormData;try{form=await req.formData();}catch{return json({error:"invalid_multipart"},400,origin);}
 if(form.get("action")!=="send_file")return json({error:"invalid_action"},400,origin);
 const initData=form.get("initData");if(typeof initData!=="string")return json({error:"unauthorized"},401,origin);
 const user=await verifyTelegramInitData(initData);if(!user)return json({error:"unauthorized"},401,origin);
 let entitlement:Record<string,unknown>;
 try{entitlement=await entitlementForUser(user.id);}catch{return json({error:"premium_status_unavailable"},503,origin);}
 if(entitlement.is_premium!==true)return json({error:"premium_required"},403,origin);
 const purpose=form.get("purpose"),document=form.get("document");
 if(!(document instanceof File)||!document.size)return json({error:"missing_file"},400,origin);
 if(document.size>MAX_FILE_BYTES)return json({error:"file_too_large"},413,origin);
 const name=document.name.replace(/[\\/\r\n\0]/g,"-").slice(0,120)||"export";
 const isBook=(purpose==="book"||purpose==="browser-book")&&name.toLowerCase().endsWith(".html")&&document.type==="text/html";
 const isBrowserBook=purpose==="browser-book"&&isBook;
 const isVip=purpose==="vip-card"&&name.toLowerCase().endsWith(".png")&&document.type==="image/png";
 if(!isBook&&!isVip)return json({error:"unsupported_file_type"},415,origin);
 const telegramForm=new FormData();
 telegramForm.set("chat_id",String(user.id));
 telegramForm.set("caption",isVip?"VIP-карточка · Мамчкин & Папчкин":"Готовая семейная книга · Мамчкин & Папчкин");
 telegramForm.set("document",new File([document],name,{type:document.type}));
 try{const response=await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendDocument`,{method:"POST",body:telegramForm});const result=await response.json();if(!response.ok||!result.ok)return json({error:"telegram_delivery_failed"},502,origin);if(isBrowserBook){const fileId=result.result?.document?.file_id;if(typeof fileId!=="string"||!fileId)return json({error:"telegram_file_id_missing"},502,origin);const token=await createDownloadToken(fileId,name,user.id);return json({ok:true,message_id:result.result?.message_id??null,download_url:FUNCTION_URL+"?download="+encodeURIComponent(token),expires_in:DOWNLOAD_TTL_SECONDS},200,origin);}return json({ok:true,message_id:result.result?.message_id??null},200,origin);}catch{return json({error:"telegram_delivery_failed"},502,origin);}
}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin")??"";
 if(req.method==="GET"){const token=new URL(req.url).searchParams.get("download");if(token)return await serveBrowserDownload(token);return json({service:"mamchkin-papchkin-telegram-bot",configured:Boolean(BOT_TOKEN&&WEBHOOK_SECRET),telegram_file_delivery:true,temporary_browser_download:true,download_link_ttl_seconds:DOWNLOAD_TTL_SECONDS,persistent_personal_media_storage:false,cloud_archive:false});}
 if(req.method==="OPTIONS"){if(!APP_ORIGINS.has(origin))return new Response(null,{status:403});return new Response(null,{status:204,headers:{"access-control-allow-origin":origin,"access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"content-type, authorization","access-control-max-age":"600","vary":"Origin"}});}
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 if(!BOT_TOKEN||!WEBHOOK_SECRET)return json({error:"Bot secrets are not configured"},503);
 const contentType=req.headers.get("content-type")??"";
 if(contentType.toLowerCase().startsWith("multipart/form-data"))return await sendUserFile(req);
 const setupKey=req.headers.get("x-setup-key")??"";
 if(safeEqual(setupKey,WEBHOOK_SECRET)){try{const result=await telegram("setWebhook",{url:FUNCTION_URL,secret_token:WEBHOOK_SECRET,allowed_updates:["message","edited_message","callback_query","pre_checkout_query"],drop_pending_updates:false});return json({ok:true,webhook:result.result});}catch{return json({error:"Telegram webhook setup failed. Check bot token and secret format."},502);}}
 if((req.headers.get("content-type")??"").toLowerCase().includes("application/json")&&!req.headers.has("x-telegram-bot-api-secret-token"))return await handlePremiumApi(req,origin);
 const suppliedSecret=req.headers.get("x-telegram-bot-api-secret-token")??"";
 if(!safeEqual(suppliedSecret,WEBHOOK_SECRET))return json({error:"Unauthorized"},401);
 let update:Record<string,any>;try{update=await req.json();}catch{return json({error:"Invalid JSON"},400);}
 if(update.pre_checkout_query){try{await answerPreCheckout(update.pre_checkout_query);return json({ok:true});}catch(error){console.error("Telegram pre-checkout failed",error);return json({error:"Could not validate payment"},502);}}
 if(update.callback_query){try{await handleMenuCallback(update.callback_query);return json({ok:true});}catch(error){console.error("Telegram menu callback failed",error);return json({error:"Could not handle menu action"},502);}}
 const message=update.message??update.edited_message,chatId=message?.chat?.id,text=typeof message?.text==="string"?message.text:"";
 if(!chatId)return json({ok:true,ignored:true});
 if(message?.successful_payment){try{const applied=await recordSuccessfulPayment(message);if(applied)await telegram("sendMessage",{chat_id:chatId,text:"Оплата получена! 👑 Premium активирован на 30 дней. Спасибо!",reply_markup:mainMenuKeyboard()});return json({ok:true,payment_recorded:applied});}catch(error){console.error("Telegram Stars payment validation failed",error);return json({error:"Payment could not be verified"},400);}}
 if(message?.refunded_payment){console.warn("Telegram Stars refund received",message.refunded_payment.telegram_payment_charge_id);return json({ok:true,refund_received:true});}
 if(!text)return json({ok:true,ignored:true});
 let reply:string;let replyMarkup:Record<string,unknown>|undefined;
 switch(commandOf(text)){
  case "/start":reply="МАМЧКИН & ПАПЧКИН ❤️\n\nСемейная игра. Общие воспоминания. Ваша история.\n\nВыберите нужный раздел:";replyMarkup=mainMenuKeyboard();break;
  case "/help":reply="МАМЧКИН & ПАПЧКИН ❤️\\n\\nВыберите нужный раздел в меню ниже. Настройки языка находятся внутри приложения. Книги и VIP-карточки отправляются в этот чат только после подтверждения.";replyMarkup=mainMenuKeyboard();break;
  case "/about":reply="МАМЧКИН & ПАПЧКИН — семейная игра, дополнительные колоды и интерактивная книга воспоминаний. ❤️";replyMarkup=mainMenuKeyboard();break;
  case "/language":reply="Выбор языка доступен в настройках приложения.";replyMarkup=mainMenuKeyboard();break;
  case "/premium":{
   if(Number(message.from?.id??0)!==Number(chatId)||message.chat?.type!=="private"){reply="Откройте личный чат с ботом и отправьте /premium.";break;}
   const userId=Number(message.from.id);
   if(isAdmin(userId)){reply="👑 Для администратора Premium активен навсегда и бесплатно.";replyMarkup=mainMenuKeyboard();break;}
   try{const current=await entitlementForUser(userId);if(current.is_premium){reply="👑 Premium активен до "+new Date(String(current.premium_expires_at)).toLocaleDateString("ru-RU")+". Автопродление: "+(current.auto_renew?"включено":"отключено")+". "+(current.auto_renew?"Для отмены отправьте /cancelpremium.":"");replyMarkup=mainMenuKeyboard();}else{const invoice=await createPremiumInvoiceLink(userId);reply="👑 Premium — 99 Telegram Stars за 30 дней. Подписка автоматически продлевается каждые 30 дней до отмены.";replyMarkup=premiumKeyboard(invoice);}}catch(error){console.error("Premium command invoice failed",error);reply="Не удалось создать счёт. Попробуйте позже.";replyMarkup=mainMenuKeyboard();}
   break;
  }
  case "/cancelpremium":{
   if(Number(message.from?.id??0)!==Number(chatId)||message.chat?.type!=="private"){reply="Откройте личный чат с ботом и отправьте /cancelpremium.";break;}
   try{const result=await cancelTelegramSubscription(Number(message.from.id));reply=result.text;}catch{reply="Не удалось отменить автопродление. Если нужна помощь, отправьте /paysupport.";}replyMarkup=mainMenuKeyboard();break;
  }
  case "/terms":reply="Условия Premium: 99 Telegram Stars за 30 дней. Подписка автоматически продлевается каждые 30 дней до отмены. Отмена отключает следующие списания, но доступ сохраняется до конца оплаченного периода. Оплата цифровых функций выполняется только Telegram Stars. Поддержка платежей: /paysupport.";replyMarkup=mainMenuKeyboard();break;
  case "/paysupport":reply="Поддержка платежей Premium ❤️\\n\\nЕсли возникла проблема с оплатой, отправьте скриншот квитанции Telegram и ваш Telegram ID пользователю @RuslanBabanov. Не отправляйте коды привязки или пароли.";replyMarkup=mainMenuKeyboard();break;
  case "/privacy":reply="Конфиденциальность ❤️\n\nЗаметки, фото, видео и аудио по умолчанию хранятся на устройстве. При экспорте выбранная книга или VIP-карточка по подтверждению отправляется через Supabase транзитом в этот чат. Supabase не сохраняет копию в Storage или базе данных; Telegram получает и хранит отправленный документ в чате. Для открытия книги в Safari приложение может создать временную ссылку на файл Telegram, действующую 10 минут; отдельная копия в Supabase не создаётся.";replyMarkup=mainMenuKeyboard();break;
  case "/link":{
   if(message.chat?.type!=="private"||!message.from?.id||Number(message.from.id)!==Number(chatId)){reply="Для безопасной привязки откройте личный чат с ботом и отправьте /link.";break;}
   try{await sendLinkInstructions(Number(chatId),Number(message.from.id));return json({ok:true});}
   catch(error){reply=error instanceof Error&&error.message==="link_code_rate_limited"?"Подождите 30 секунд и запросите новый код командой /link.":"Не удалось создать код привязки. Попробуйте позже.";replyMarkup=backMenuKeyboard();}
   break;
  }
  default:reply="Чтобы начать, отправьте /start. ❤️";
 }
 try{await telegram("sendMessage",{chat_id:chatId,text:reply,...(replyMarkup?{reply_markup:replyMarkup}:{})});return json({ok:true});}catch{return json({error:"Could not send Telegram reply"},502);}
});
