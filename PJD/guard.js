'use strict';
PJD.guard=(()=>{
 let hold=null,changed=false,stale=false;
 // An unpacked extension reload leaves scripts attached to existing tabs.
 // This is a per-tab condition, never a site-wide hold.
 function live(error){
   if(stale)return false;
   try{if(chrome.runtime?.id&&!/extension context invalidated/i.test(error?.message||''))return true}catch{}
   changed=stale=true;
   update({stale:true,reason:'PJD 已更新或停用，请刷新当前网页',until:0});
   return false;
 }
 async function send(message){
   if(!live())throw Error(hold.reason);
   try{return await chrome.runtime.sendMessage(message)}
   catch(e){if(!live(e))throw Error(hold.reason);throw e}
 }
 function describe(h){
   return [h.source,h.reason,h.at?new Date(h.at).toLocaleString():''].filter(Boolean).join(' · ');
 }
 const listeners=new Set(),waitListeners=new Set(),sleepers=new Set();
 let waits=PJD.waitDefaults,waitsChanged=false;
 function watchWaits(fn){waitListeners.add(fn);fn(waits);return ()=>waitListeners.delete(fn)}
 function loadWaits(values){
   waits=PJD.normalizeWaits(values);
   for(const wake of [...sleepers])wake();
   for(const fn of waitListeners)fn(waits);
 }
 function sleepInterval(ms){
   return new Promise(resolve=>{
     function wake(){clearTimeout(id);sleepers.delete(wake);resolve()}
     const id=setTimeout(wake,ms);sleepers.add(wake);
   });
 }
 let autoPause=true,modeChanged=false,timer,renderSwitch=()=>{};
 function bindAutoPause(button,hint){
   let saving=false;
   renderSwitch=()=>{
     button.disabled=saving||!!hold?.stale||!!hold?.local;
     button.setAttribute('aria-checked',String(autoPause));
     button.textContent='自动保护暂停 · '+(autoPause?'开':'关');
     hint.textContent=autoPause?
       (hold&&!hold.stale&&!hold.local?'关闭将解除插件暂停，网站要求的等待时间仍有效。':'遇到拒绝访问或验证时，暂停全部任务。'):
       '仅停止出错的任务，不自动重试。仍遵守网站要求的等待时间。';
   };
   button.onclick=async event=>{
     if(!event?.isTrusted||button.disabled||!live())return;
     saving=true;renderSwitch();
     let error='';
     try{
       const r=await send({op:'pjd:autoPause',enabled:!autoPause});
       if(!r?.ok)throw Error(r?.error||'未能保存设置');
     }catch(e){error=e.message}
     finally{saving=false;renderSwitch();if(error)hint.textContent=error}
   };
   renderSwitch();
 }
 function expire(){
   if(!hold?.timed)return;
   const left=hold.until-Date.now();
   if(left<=0)update(null);
   else timer=setTimeout(expire,Math.min(left,2147483647));
 }
 function update(next){
   if(stale&&!next?.stale)return;
   clearTimeout(timer);
   hold=next?.timed&&next.until<=Date.now()?null:next||null;
   if(hold?.timed)expire();
   renderSwitch();
   for(const fn of listeners)fn(hold);
 }
 (PJD.bridge||chrome.storage.onChanged).addListener((d,area)=>{
   if(area==='local'&&d.waitTimes){waitsChanged=true;loadWaits(d.waitTimes.newValue)}
   if(area==='local'&&d.autoPause){modeChanged=true;autoPause=d.autoPause.newValue!==false;renderSwitch()}
   if(area==='local'&&d.trafficHold){changed=true;update(d.trafficHold.newValue)}
 });
 const ready=PJD.storage('get',{trafficHold:null,autoPause:true,waitTimes:null}).then(data=>{
   if(!waitsChanged)loadWaits(data.waitTimes);
   if(!modeChanged)autoPause=data.autoPause!==false;
   renderSwitch();
   if(!changed)update(data.trafficHold);
 }).catch(e=>{if(live(e))update({reason:'无法读取保护状态，请刷新页面',until:0,local:true})});
 function check(){
   if(hold?.timed&&hold.until<=Date.now())update(null);
   if(!live()||hold)throw Error(hold.reason+'，PJD 已暂停，请查看下载管理器');
 }
 async function permit(kind,valid=()=>true){
   await ready;
   const ensure=()=>{
     check();
     if(!valid())throw new DOMException('已取消','AbortError');
   };
   for(;;){
     ensure();
     const snapshot=waits;
     const r=await send({op:'pjd:permit',kind});
     if(r?.hold)update(r.hold);
     ensure();
     if(r?.ok)return;
     if(!r?.wait)throw Error(r?.error||'无法确认请求间隔，已停止');
     const end=Date.now()+r.wait;
     while(waits===snapshot&&Date.now()<end){
       await sleepInterval(Math.min(200,end-Date.now()));
       ensure();
     }
   }
 }
 async function block(reason,retry,source=''){
   if(!live())throw Error(hold.reason);
   const until=!retry?0:/^\d+$/.test(retry)?Date.now()+Number(retry)*1000:Date.parse(retry)||0;
   const r=await send({op:'pjd:block',reason,until,source});
   if(r?.hold)update(r.hold);
   const error=Error(reason+(r?.stopped?'，已停止此任务':r?.error?'，'+r.error:'，PJD 已暂停，请查看下载管理器'));
   error.denied=true;error.reason=reason;error.source=source;
   throw error;
 }
 function inspect(doc){
   if(!doc)return '';
   const code=doc.defaultView?.performance?.getEntriesByType('navigation')[0]?.responseStatus;
   if([401,403,429].includes(code))return '网站返回 '+code;
   const title=(doc.title||doc.querySelector('title')?.textContent||'').trim();
   const head=(doc.querySelector('h1')?.textContent||'').trim();
   const denied=/^(?:HTTP(?: ERROR)?\s*)?(?:403\b|429\b|Forbidden\b|Access denied\b|Too many requests\b|Just a moment\b|Attention Required!\s*\| Cloudflare|請稍候|请稍候|安全驗證|安全验证|人機驗證|人机验证|拒绝访问|拒絕訪問)/i;
   const plain=(!title&&!head&&doc.querySelector('body')?.childElementCount===0)?doc.querySelector('body').textContent.trim():'';
   if(denied.test(title)||denied.test(head)||denied.test(plain)||doc.querySelector('#challenge-running,#challenge-stage,#cf-challenge-running,#challenge-form,#cf-error-details,script[src*="/cdn-cgi/challenge-platform/"][src*="/orchestrate/"]'))return '网站要求验证或拒绝访问';
   if(/^\/(?:login|signin)\b/i.test(doc.location?.pathname||'')||
     (doc.readyState!=='loading'&&doc.querySelector('form[action*="/login"] input[type=password]')&&!doc.querySelector('#book-name,.number,img[id^="album_photo"],a[href*="/album/"]')))return '网站要求登录';
   return '';
 }
 // Observe only status codes the browser exposes for reader image requests.
 function watchMedia(win,onStop){
   if(!win?.PerformanceObserver)return;
   const observer=new win.PerformanceObserver(list=>{
     if(hold)return;
     for(const e of list.getEntries()){
       if([403,429].includes(e.responseStatus)&&/\/media\/photos\//.test(e.name)){
         observer.disconnect();
         const reason='阅读图片返回 '+e.responseStatus;
         block(reason,null,'阅读图片').catch(()=>{});
         onStop?.(reason);
         return;
       }
     }
   });
   try{observer.observe({type:'resource',buffered:true})}catch{return}
   return ()=>observer.disconnect();
 }
 async function response(r,source=''){
   if([401,403,429].includes(r.status)||r.headers.get('cf-mitigated')==='challenge'||/\/(?:login|signin)\b/i.test(r.url)){
     let reason=[401,403,429].includes(r.status)?'网站返回 '+r.status:'网站要求登录或验证';
     if(r.headers.get('cf-mitigated')==='challenge'&&[401,403,429].includes(r.status))reason+='（需要网站验证）';
     return block(reason,r.headers.get('Retry-After'),source);
   }
   check();PJD.checkResponse(r);
   const d=PJD.parseHtml(await r.text());
   const reason=inspect(d);
   if(reason)return block(reason,null,source);
   check();return d;
 }
 async function resume(event){
   if(event&&(!event.isTrusted||inspect(document)))throw Error('请先确认当前网站可正常使用');
   if(!live())throw Error(hold.reason);
   if(hold?.local)throw Error(hold.reason);
   const r=await send({op:'pjd:resume',fromFavorites:!!event,expected:hold?.until});
   if(r?.hold)update(r.hold);
   if(!r?.ok)throw Error(r?.error||'暂时无法解除暂停');
   // A new stop may have arrived between sending the message and receiving the reply.
   if(hold&&!stale){
     const data=await PJD.storage('get','trafficHold');
     if(!data.trafficHold&&hold)update(null);
   }
 }
 return {watchWaits,get waits(){return waits},bindAutoPause,get autoPause(){return autoPause},live,describe,send,watchMedia,ready,permit,check,block,inspect,response,resume,get hold(){return hold},
   watch(fn){listeners.add(fn);fn(hold);return ()=>listeners.delete(fn)}};
})();
