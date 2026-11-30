/* MP_VIP_PASSES_V1 — separate, local and idempotent VIP award ledger */
(function(){
'use strict';
const KEY='mp2_vip_passes_v1',LEGACY='mp2_secret';
const now=()=>Date.now();
function monthEndFrom(start,months){
 const d=new Date(start),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+months);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return d.getTime();
}
function id(){return 'vip-'+now().toString(36)+'-'+Math.random().toString(36).slice(2,10)}
function read(){
 let previousRaw=null;
 try{
  previousRaw=localStorage.getItem(KEY);
  const raw=JSON.parse(previousRaw||'null');
  if(raw&&raw.version===1&&Array.isArray(raw.passes)&&Array.isArray(raw.events))return raw;
 }catch(_){}
 const state={version:1,passes:[],events:[]};
 if(previousRaw){try{localStorage.setItem(KEY+'_recovery',previousRaw)}catch(_){}}
 // Copy only records carrying explicit markers from the former VIP implementation.
 try{
  const legacy=JSON.parse(localStorage.getItem(LEGACY)||'{}');
  for(const item of Array.isArray(legacy.rewards)?legacy.rewards:[]){
   if(!item||!(item.type==='vip'||item.kind==='vip'||item.vipPass===true||item.vipId)||!(item.receivedAt||item.startsAt)||!item.usageLimit)continue;
   const eventId='legacy-secret-'+String(item.id||state.passes.length);
   if(state.events.includes(eventId))continue;
   const receivedAt=Number(item.receivedAt||item.startsAt||item.id)||now();
   state.passes.push({
    id:String(item.vipId||('vip-legacy-'+String(item.id||state.passes.length))),
    eventId,title:item.customTitle||'VIP-абонемент',description:item.customText||'Ранее выданная привилегия',
    receivedAt,startsAt:Number(item.startsAt)||receivedAt,expiresAt:Number(item.expires)||monthEndFrom(receivedAt,1),
    durationMonths:Math.max(1,Number(item.durationMonths)||1),usageLimit:Math.max(1,Number(item.usageLimit)||1),
    usedCount:Math.max(0,Number(item.usedCount)||0),owner:item.owner||'Не указан',recipient:item.from||'Не указан',
    status:item.status||'active',pendingUse:null,pendingTransfer:null,
    history:[{at:receivedAt,action:'migrated',by:item.owner||'Не указан',note:'Перенесён из прежнего локального формата'}]
   });
   state.events.push(eventId);
  }
 }catch(_){}
 try{localStorage.setItem(KEY,JSON.stringify(state))}catch(_){}
 return state;
}
let state=read();
function persist(){try{localStorage.setItem(KEY,JSON.stringify(state));return true}catch(_){throw new Error('Не удалось сохранить VIP-абонемент на устройстве')}}
function find(passId){return state.passes.find(p=>p.id===String(passId))}
function addHistory(pass,action,by,note){pass.history=Array.isArray(pass.history)?pass.history:[];pass.history.unshift({at:now(),action,by:String(by||''),note:String(note||'')});}
function refreshStatus(pass){
 const used=Math.min(pass.usageLimit,Math.max(0,pass.usedCount));
 if(used>=pass.usageLimit)pass.status='used';
 else if(now()>pass.expiresAt)pass.status='expired';
 else if(now()<Number(pass.startsAt||pass.receivedAt||0))pass.status='scheduled';
 else pass.status=used?'partial':'active';
}
function award(input){
 if(!input||!input.eventId)throw new Error('Для выдачи VIP нужен ID события испытания');
 const eventId=String(input.eventId);
 const existing=state.passes.find(p=>p.eventId===eventId);
 if(existing)return existing;
 const receivedAt=Number(input.receivedAt)||now(),owner=String(input.owner||'Игрок'),recipient=String(input.recipient||'Партнёр');
 const pass={id:id(),eventId,title:String(input.title||'VIP-абонемент'),description:String(input.description||'Право выбрать одну привилегию, согласованную с партнёром.'),mode:String(input.mode||'base'),challengeTitle:String(input.challengeTitle||''),receivedAt,startsAt:receivedAt,expiresAt:monthEndFrom(receivedAt,1),durationMonths:1,usageLimit:1,usedCount:0,owner,recipient,status:'active',pendingUse:null,pendingTransfer:null,history:[{at:receivedAt,action:'issued',by:'Игра',note:'Награда за успешное испытание: '+String(input.challengeTitle||'Испытание')}]};
 state.passes.unshift(pass);state.events.push(eventId);if(state.events.length>2000)state.events=state.events.slice(-2000);persist();return pass;
}
function awardForOutcome(input){if(!input||input.success!==true)return null;return award(input)}
function requestUse(passId,by){
 const p=find(passId);if(!p)throw new Error('Абонемент не найден');
 if(p.owner!==String(by))throw new Error('Запросить использование может только владелец');
 refreshStatus(p);if(p.status==='scheduled')throw new Error('Абонемент ещё не вступил в силу');if(p.status==='expired'||p.status==='used')throw new Error('Срок действия или лимит использований исчерпан');
 if(p.pendingUse)throw new Error('Запрос на использование уже ожидает ответа');
 if(p.pendingTransfer)throw new Error('Сначала завершите или отмените передачу абонемента');
 p.pendingUse={requestedAt:now(),requestedBy:String(by),recipient:p.recipient};addHistory(p,'use-requested',by,'Ожидает согласия партнёра');persist();return p;
}
function respondUse(passId,by,accepted){
 const p=find(passId);if(!p||!p.pendingUse)throw new Error('Нет ожидающего запроса на использование');
 if(p.pendingUse.recipient!==String(by))throw new Error('Подтвердить использование может только получатель запроса');
 p.pendingUse=null;
 if(accepted&&(now()>p.expiresAt||now()<Number(p.startsAt||p.receivedAt||0))){refreshStatus(p);addHistory(p,'use-expired',by,'Период действия ещё не начался или уже истёк до подтверждения');persist();throw new Error('Абонемент ещё не действует или срок его действия истёк');}
 if(accepted){p.usedCount=Math.min(p.usageLimit,p.usedCount+1);addHistory(p,'use-approved',by,'Использование согласовано');}
 else addHistory(p,'use-declined',by,'Партнёр отказал в использовании');
 refreshStatus(p);persist();return p;
}
function requestTransfer(passId,by,to){
 const p=find(passId);if(!p)throw new Error('Абонемент не найден');
 if(p.owner!==String(by))throw new Error('Передать абонемент может только владелец');
 if(!to||String(to)===p.owner)throw new Error('Укажите другого владельца');
 if(p.pendingTransfer)throw new Error('Передача уже ожидает ответа');
 refreshStatus(p);if(p.status==='expired'||p.status==='used')throw new Error('Истёкший или использованный абонемент нельзя передать');
 if(p.pendingUse)throw new Error('Сначала завершите запрос на использование');
 p.pendingTransfer={from:p.owner,to:String(to),requestedAt:now()};addHistory(p,'transfer-requested',by,'Ожидает добровольного принятия: '+String(to));persist();return p;
}
function respondTransfer(passId,by,accepted){
 const p=find(passId);if(!p||!p.pendingTransfer)throw new Error('Нет ожидающего предложения передачи');
 if(p.pendingTransfer.to!==String(by))throw new Error('Принять передачу может только указанный получатель');
 const request=p.pendingTransfer;p.pendingTransfer=null;
 refreshStatus(p);if(accepted&&(p.status==='expired'||p.status==='used')){addHistory(p,'transfer-expired',by,'Передача не выполнена: абонемент истёк или использован');persist();throw new Error('Истёкший или использованный абонемент нельзя передать');}
 if(accepted){p.owner=request.to;p.recipient=request.from;addHistory(p,'transfer-accepted',by,'Новый владелец добровольно принял абонемент');}
 else addHistory(p,'transfer-declined',by,'Предложение передачи отклонено');
 persist();return p;
}
function configureDates(passId,by,startDate,endDate,limit){
 const p=find(passId);if(!p)throw new Error('Абонемент не найден');
 if(p.owner!==String(by))throw new Error('Настраивать абонемент может только владелец');
 const parse=(value,end)=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value||''));if(!m)return NaN;const d=new Date(+m[1],+m[2]-1,+m[3],end?23:0,end?59:0,end?59:0,end?999:0);return d.getFullYear()===+m[1]&&d.getMonth()===+m[2]-1&&d.getDate()===+m[3]?d.getTime():NaN};
 const start=parse(startDate,false),end=parse(endDate,true);
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)throw new Error('Укажите корректные даты: окончание не может быть раньше начала');
 limit=Math.max(1,Math.min(20,Math.floor(Number(limit)||1)));
 if(limit<p.usedCount)throw new Error('Нельзя установить лимит ниже уже использованного количества');
 p.startsAt=start;p.expiresAt=end;p.usageLimit=limit;
 p.durationMonths=Math.max(1,(new Date(end).getFullYear()-new Date(start).getFullYear())*12+new Date(end).getMonth()-new Date(start).getMonth());
 refreshStatus(p);addHistory(p,'dates-configured',by,'Период: '+String(startDate)+' — '+String(endDate)+'; использований: '+limit);persist();return p;
}
function configure(passId,by,months,limit){
 const p=find(passId);if(!p)throw new Error('Абонемент не найден');
 if(p.owner!==String(by))throw new Error('Настраивать абонемент может только владелец');
 months=Math.max(1,Math.min(12,Math.floor(Number(months)||1)));limit=Math.max(1,Math.min(20,Math.floor(Number(limit)||1)));
 if(limit<p.usedCount)throw new Error('Нельзя установить лимит ниже уже использованного количества');
 p.durationMonths=months;p.usageLimit=limit;p.expiresAt=monthEndFrom(p.receivedAt,months);refreshStatus(p);
 addHistory(p,'configured',by,'Срок: '+months+' мес.; использований: '+limit);persist();return p;
}
window.MPVipPasses={list:()=>state.passes.slice(),get:passId=>find(passId)||null,award,awardForOutcome,requestUse,respondUse,requestTransfer,respondTransfer,configure,configureDates,monthEndFrom};
})();