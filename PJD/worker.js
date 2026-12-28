importScripts('common.js');

const manager=chrome.runtime.getURL('manager.html');
async function show(){
 const t=(await chrome.tabs.query({url:manager}))[0];
 if(t){await chrome.tabs.update(t.id,{active:true});await chrome.windows.update(t.windowId,{focused:true})}
 else await chrome.tabs.create({url:manager});
}
chrome.action.onClicked.addListener(show);
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m.op==='show'){show().then(()=>reply(true),()=>reply(false));return true}
});

// One clock for all extension contexts. A waiting client holds no reservation.
// Session storage survives service worker suspension. A stop persists across restarts.
let serial=Promise.resolve();
async function traffic(m,sender){
 let {trafficHold:hold,autoPause,waitTimes}=await chrome.storage.local.get({trafficHold:null,autoPause:true,waitTimes:null});
 const now=Date.now();
 if(hold?.timed&&hold.until<=now){
   await chrome.storage.local.remove('trafficHold');hold=null;
 }
 if(m.op==='pjd:autoPause'){
   const allowed=sender.url===manager||(sender.frameId===0&&/^https:\/\/18comic\.vip\//.test(sender.url||''));
   if(!allowed||typeof m.enabled!=='boolean')return {error:'请在 PJD 面板中操作'};
   const patch={autoPause:m.enabled};
   if(!m.enabled&&hold){
     // Older holds did not distinguish the extension cooldown from Retry-After.
     const server=hold.retryUntil??(hold.at&&hold.until<=hold.at+300000?0:hold.until);
     patch.trafficHold=server>now?{...hold,until:server,retryUntil:server,timed:true}:null;
   }
   await chrome.storage.local.set(patch);
   return {ok:true};
 }
 if(m.op==='pjd:block'){
   const retryUntil=Math.max(Number(m.until)||0,hold?.retryUntil||0,hold?.timed?hold.until:0);
   if(autoPause===false&&retryUntil<=now)return {stopped:true};
   const until=autoPause===false?retryUntil:Math.max(hold?.until||0,now+300000,retryUntil);
   const next={reason:m.reason,until,retryUntil,timed:autoPause===false,source:m.source||'',at:now};
   await chrome.storage.local.set({trafficHold:next});
   return {hold:next};
 }
 if(m.op==='pjd:resume'){
   const fromFavorites=m.fromFavorites&&sender.frameId===0&&
     /^https:\/\/18comic\.vip\/user\/[^/?#]+\/favorite\/albums\/?(?:[?#].*)?$/.test(sender.url||'');
   if(sender.url!==manager&&!fromFavorites)return {hold,error:'请从 PJD 管理器或收藏页确认'};
   if(!hold)return {ok:true};
   if(now<hold.until)return {hold,error:'请等待冷却结束再手动解除'};
   if(m.expected!==hold.until)return {hold,error:'保护状态已变化，请重新确认'};
   await chrome.storage.local.remove('trafficHold');
   return {ok:true};
 }
 if(hold)return {hold};
 if(!['album','scan','reader','page'].includes(m.kind))return {error:'未知请求'};
 // Per-kind start times are shared by all tabs. A new interval applies even
 // if the previous start was recorded with a different setting.
 const gap=PJD.normalizeWaits(waitTimes)[m.kind];
 const {pjdStarts:starts={}}=await chrome.storage.session.get('pjdStarts');
 const at=Date.now(),last=starts[m.kind];
 if(gap>0&&last!=null&&last<=at&&at-last<gap)return {wait:gap-(at-last)};
 starts[m.kind]=at;
 await chrome.storage.session.set({pjdStarts:starts});
 return {ok:true};
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(s.id!==chrome.runtime.id||!['pjd:permit','pjd:block','pjd:resume','pjd:autoPause'].includes(m.op))return;
 const result=serial.then(()=>traffic(m,s));
 serial=result.catch(()=>{});
 result.then(reply,()=>reply({error:'无法读取保护状态，请暂停使用 PJD'}));
 return true;
});

// Look only at matching, already-open work pages. Never open, focus or refresh tabs.
async function downloadBooks(ids){
 if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||!/^\d+$/.test(id)))throw Error('下载编号无效');
 const wanted=new Set(ids),books={},issues={};
 const tabs=await chrome.tabs.query({url:PJD.host+'/album/*'});
 const candidates=tabs.filter(t=>!t.incognito&&!t.discarded&&t.id!=null&&wanted.has(PJD.idOf(t.url)));
 await Promise.all(candidates.map(async tab=>{
   const id=PJD.idOf(tab.url);
   let timer;
   try{
     const info=await Promise.race([
       chrome.tabs.sendMessage(tab.id,{op:'pjd:readBook',id},{frameId:0}),
       new Promise(resolve=>{timer=setTimeout(resolve,3000)})
     ]);
     if(info?.id!==id)throw Error();
     if(info.error){issues[id]=info.error;return}
     const b=info.book;
     if(b?.id!==id||!Array.isArray(b.chapters)||!b.chapters.length||
         b.chapters.some(c=>typeof c.id!=='string'||!/^\d+$/.test(c.id)))throw Error();
     books[id]=b;
   }catch{issues[id]='请确认作品页已载入，插件更新前打开的页面需手动刷新'}
   finally{clearTimeout(timer)}
 }));
 for(const id of Object.keys(books))delete issues[id];
 return {books,issues};
}
// Only a running offscreen job can request a dedicated tab. Polling reads
// browser state only. There is no network retry or alternate URL on denial.
async function batchTab(m){
 const {id,previous,owner}=m;
 if(typeof id!=='string'||!/^\d+$/.test(id)||!owner)throw Error('任务编号无效');
 const {trafficHold}=await chrome.storage.local.get('trafficHold');
 if(trafficHold&&(!trafficHold.timed||trafficHold.until>Date.now()))throw Error('下载已暂停');
 const readerToken=m.readerToken;
 if(readerToken&&!/^pjd-[a-f0-9-]{36}$/.test(readerToken))throw Error('阅读任务无效');
 if(m.step==='open'&&!previous){
   const url=PJD.host+(readerToken?'/photo/'+id+'#'+readerToken:'/album/'+id);
   const tab=await chrome.tabs.create({url,active:true});
   if(!Number.isInteger(tab.id))throw Error('未能创建专用标签页');
   return {tabId:tab.id};
 }
 const tabId=m.step==='open'?previous?.tabId:m.tabId;
 if(!Number.isInteger(tabId))throw Error('专用标签页无效');
 let tab;
 try{tab=await chrome.tabs.get(tabId)}catch{throw Error('专用标签页已关闭，队列已保留')}
 if(tab.discarded||tab.incognito)throw Error('专用标签页不可用，队列已保留');
 const ask=async msg=>{
   let timer;
   try{
     return await Promise.race([chrome.tabs.sendMessage(tabId,msg,{frameId:0}),
       new Promise(resolve=>{timer=setTimeout(resolve,4500)})]);
   }catch{return null}finally{clearTimeout(timer)}
 };
 if(m.step==='close'){
   if(!previous?.photo||previous.tabId!==tabId||previous.id!==id||!previous.key||
      tab.pendingUrl||!tab.url||tab.url.split('#')[0]!==previous.url.split('#')[0]||PJD.idOf(tab.url,'photo')!==id)return {closed:false};
   const verified=await ask({op:'pjd:verifyFinished',owner,id,key:previous.key,url:tab.url});
   if(!verified?.owned)return {closed:false};
   const final=await chrome.tabs.get(tabId);
   if(final.pendingUrl||final.url!==tab.url||final.discarded||final.incognito||final.pinned)return {closed:false};
   await chrome.tabs.remove(tabId);
   return {closed:true};
 }
 if(m.step==='open'){
   const same=previous.photo?tab.url?.split('#')[0]===previous.url.split('#')[0]:tab.url===previous.url;
   if(!previous.key||tab.pendingUrl||!same)
     throw Error('专用标签页已被切换，已停止以保留当前页面');
   const moved=await ask({op:'pjd:advanceBook',owner,id:previous.id,next:id,key:previous.key,url:previous.url,readerToken});
   if(moved?.error)return moved;
   if(!moved?.moving)throw Error('专用标签页已更改或刷新，队列已保留');
   return {tabId};
 }
 if(m.step!=='read')throw Error('无效的批量操作');
 // The DOM can be usable long before unrelated subresources finish loading.
 if(tab.pendingUrl||!tab.url||tab.url==='about:blank')return {waiting:true};
 if(previous&&tab.url===previous.url)return {waiting:true};
 if(PJD.idOf(tab.url)!==id)throw Error('专用页发生跳转，请检查登录或验证状态');
 const info=await ask({op:'pjd:readBook',owner,id});
 // A local script may still be starting as navigation commits.
 if(!info)return {waiting:true,missing:tab.status!=='loading'};
 if(info.waiting&&info.id===id)return {waiting:true};
 if(info.id!==id)throw Error('未能读取专用页，请检查页面是否加载正常');
 if(info.error)return info;
 if(!info.key||PJD.idOf(info.url)!==id||info.book?.id!==id||!info.book.chapters?.length||
    info.book.chapters.some(c=>!/^\d+$/.test(c.id)))throw Error('专用页作品目录无效');
 return {book:info.book,previous:{tabId,id,url:info.url,key:info.key}};
}
// Only the extension's manager may start or control a batch.
const engineURL=chrome.runtime.getURL('background.html');
let commands=Promise.resolve();
async function engine(command,args){
 const contexts=await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT'],documentUrls:[engineURL]});
 if(!contexts.length){
   if(command!=='start')return {running:false};
   await chrome.offscreen.createDocument({url:'background.html',reasons:['DOM_PARSER','DOM_SCRAPING','BLOBS'],
     justification:'在后台解析用户选中的作品、读取站内阅读器已显示的画面，并将图片打包为 ZIP。'});
 }
 const ask=cmd=>chrome.runtime.sendMessage({op:'pjd:run',command:cmd,args});
 if(command==='idle'){
   const state=await ask('state');
   if(state&&!state.running)await chrome.offscreen.closeDocument();
   return {ok:true};
 }
 return ask(command);
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(s.id!==chrome.runtime.id)return;
 let job;
 if((s.url===manager&&m.op==='pjd:command'&&['start','pause','resume','stop','state'].includes(m.command))||
    (s.url===engineURL&&m.op==='pjd:command'&&m.command==='idle')){
   job=commands.then(()=>engine(m.command,m.args));
   commands=job.catch(()=>{});
 }else if(s.url===manager&&m.op==='pjd:downloadBooks'){
   job=downloadBooks(m.ids);
 }else if(s.url===engineURL&&!s.tab&&m.op==='pjd:batchTab'){
   job=batchTab(m);
 }else if(s.url===engineURL&&m.op==='pjd:store'){
   const {method,value}=m;
   if(method==='get')job=chrome.storage.local.get(value);
   else if(method==='set'&&Object.keys(value).every(k=>k==='queue'||/^done:\d+$/.test(k)))job=chrome.storage.local.set(value);
   else{reply({error:'无效的后台存储操作'});return}
   job=job.then(data=>({data}));
 }else return;
 job.then(reply,e=>reply({error:e.message||'后台服务不可用'}));
 return true;
});
chrome.storage.onChanged.addListener((diff,area)=>{
 if(area!=='local')return;
 const delta={};
 for(const k of ['trafficHold','autoPause','waitTimes'])if(diff[k])delta[k]=diff[k];
 if(Object.keys(delta).length)chrome.runtime.sendMessage({op:'pjd:settings',delta}).catch(()=>{});
});

// Forward a new browser protection hold only to an already authorized local host.
chrome.storage.onChanged.addListener((diff,area)=>{
 const hold=diff.trafficHold?.newValue;
 if(area!=='local'||!hold||!chrome.permissions)return;
 chrome.permissions.contains({permissions:['nativeMessaging']}).then(yes=>{
   if(yes)return chrome.runtime.sendNativeMessage('com.pjd.local',{op:'block',until:hold.until||0});
 }).catch(()=>{});
});
