'use strict';
// Executed only in the manager after a user submits or resumes a batch.
(()=>{
 const site='https://18comic.vip',validId=s=>typeof s==='string'&&/^\d{1,15}$/.test(s);
 PJD.prepareChrome=async function(msg,items,send,signal,progress){
   const g=PJD.guard;
   const check=()=>{signal.throwIfAborted();g.check()};
   const selected=new Map(items.map(i=>[String(i.id),i]));
   const last={};let label='核对本地队列',key,committing=false;
   const owner=crypto.randomUUID();
   let tabId,previous,delivery='',lastStage='';
   function stage(detail){
     const value=label+' · '+detail;
     if(lastStage!==value){lastStage=value;progress(value)}
   }
   const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
   const stopped='专用标签页已关闭或切换，原任务未清除';
   async function current(){
     let tab;
     try{tab=await chrome.tabs.get(tabId)}catch{throw Error(stopped)}
     if(!tab||tab.discarded||tab.incognito)throw Error(stopped);
     return tab;
   }
   function same(tab,doc){
     if(!tab.url||tab.pendingUrl)return false;
     const u=new URL(tab.url);
     return u.origin===site&&!u.username&&!u.password&&(!u.hash||u.hash===doc.tag)&&new RegExp('^/'+doc.kind+'/'+doc.id+'(?:/|$)').test(u.pathname);
   }
   async function ask(m){
     let timer;
     try{
       const result=await Promise.race([
         chrome.tabs.sendMessage(tabId,{...m,owner,op:'pjd:catalogTab'},{frameId:0}),
         new Promise(resolve=>{timer=setTimeout(resolve,3000)})]);
       delivery=result?'':result===undefined?'未收到页面确认':'页面未返回数据';
       return result;
     }catch(e){
       delivery=/receiving end|could not establish/i.test(e.message)?'页面脚本尚未就绪':'页面通信中断';
       return null;
     }finally{clearTimeout(timer)}
   }
   async function failOnDenial(answer){
     if(answer?.denied)await g.block(answer.error,null,label);
   }
   async function visit(kind,id){
     const next={kind,id,tag:'#pjd-catalog-'+crypto.randomUUID()};
     let unconfirmed=false;
     stage(previous?'正在切换专用页':'正在打开专用页');
     if(!previous){
       const created=await chrome.tabs.create({url:site+'/'+kind+'/'+id+next.tag,active:true});
       tabId=created?.id;
       if(!Number.isInteger(tabId))throw Error('未能打开专用标签页');
     }else{
       const t=await current();check();
       if(!same(t,previous))throw Error(stopped);
       const ack=await ask({...previous,action:'move',nextKind:kind,nextId:id,nextTag:next.tag});
       await failOnDenial(ack);
       if(ack&&!ack.moving)throw Error(ack.error||stopped);
       // The old document may disappear before its reply arrives. Observe the
       // target in the same tab. Never issue a second navigation.
       unconfirmed=!ack;
     }
     const until=Date.now()+45000;
     let missingSince=0,invalidSince=0,lastError;
     const started=Date.now();
     while(Date.now()<until){
       check();
       const t=await current();check();
       if(t.pendingUrl||t.url==='about:blank'||!t.url||(previous&&same(t,previous))){
         if(unconfirmed&&!t.pendingUrl&&t.status==='complete'&&Date.now()-started>4000)
           throw Error('未确认专用页切换，已停止，未重复跳转');
         stage('等待专用页载入');
         await sleep(180);continue;
       }
       if(!same(t,next))throw Error('专用页已跳转或切换，请确认登录与阅读权限');
       const info=await ask({...next,action:'read'});
       check();await failOnDenial(info);
       if(!info||info.waiting){
         const reason=info?.stage||delivery||'等待专用页响应';
         stage(reason);
         lastError=reason+'超时，请检查专用页和扩展的网站访问权限';
         if(!info&&t.status==='complete'){
           missingSince=missingSince||Date.now();
           if(Date.now()-missingSince>=5000)throw Error(lastError);
         }else missingSince=0;
         await sleep(250);continue;
       }
       if(info.error){
         lastError=info.error;stage(lastError);
         if(!invalidSince)invalidSince=Date.now();
         if(info.incomplete&&Date.now()-invalidSince<6000){await sleep(250);continue}
         throw Error(info.error);
       }
       if(!info.docKey||info.id!==id||info.kind!==kind||info.tag!==next.tag)throw Error(stopped);
       previous={...next,docKey:info.docKey};
       return info;
     }
     throw Error(lastError||'专用页载入超时，已保留页面供检查');
   }
   async function verifyTab(){
     if(!previous||!same(await current(),previous))throw Error(stopped);
     const r=await ask({...previous,action:'verify'});
     await failOnDenial(r);
     if(!r?.verified)throw Error(r?.error||stopped);
   }
   async function page(kind,id,gentle){
     check();
     if(!validId(id))throw Error('作品或章节编号无效');
     const channel=kind==='album'?'album':'reader';
     const gap=gentle?(kind==='album'?1500:700):0;
     const wait=gap-(Date.now()-(last[kind]||0));
     if(wait>0)await sleep(wait);
     check();
     await g.permit(channel,()=>!signal.aborted);
     check();
     last[kind]=Date.now();
     return visit(kind,id);
   }

   const releaseNotice=PJD.watchTabNotice?.('local',owner,()=>tabId);
   try{
     check();
     const plan=await send({...msg,op:'plan',mode:msg.op});
     if(plan?.error)throw Error(plan.error);
     key=plan?.key;
     if(!key||!Array.isArray(plan.ids)||!plan.ids.length||new Set(plan.ids).size!==plan.ids.length||
        plan.ids.some(id=>!validId(id)||!selected.has(id)))throw Error('本地队列与所选作品不一致，请刷新后确认');
     for(const [i,id] of plan.ids.entries()){
       const book='JM'+id+'（'+(i+1)+'/'+plan.ids.length+'）';
       label=book+' · 作品目录';progress(label);
       const {book:meta}=await page('album',id,plan.gentle);
       if(!meta||!Array.isArray(meta.chapters)||meta.chapters.some(c=>!validId(c.id)))throw Error('作品清单无效');
       if(!meta.chapters.length||meta.chapters.length>5000)throw Error('章节数异常');
       for(const [n,ch] of meta.chapters.entries()){
         label=book+' · 章节 '+(n+1)+'/'+meta.chapters.length;progress(label);
         const {pages}=await page('photo',ch.id,plan.gentle);
         if(!pages?.urls?.length)throw Error('未读到图片清单');
         const part={op:'catalog',key,id,cid:ch.id,label:String(ch.label||'').slice(0,100),index:n+1,parts:meta.chapters.length,
           title:String(meta.title||'').slice(0,200),author:String(meta.author||'').slice(0,100),expected:meta.expectedPages||0,urls:pages.urls,cutoff:pages.cutoff};
         if(new TextEncoder().encode(JSON.stringify(part)).length>950000)throw Error('章节清单过大');
         check();
         stage('正在交接 '+pages.urls.length+' 页清单');
         const r=await send(part);
         if(!r?.accepted)throw Error(r?.error||'本地服务未确认章节清单');
       }
     }
     check();await verifyTab();check();committing=true;label='提交本地下载';progress('正在交给本地服务',true);
     const result=await send({op:'commit',key});
     if(result?.running){
       // Never close a different page, a refreshed document or a verification prompt.
       try{
         const final=await current();
         if(same(final,previous)&&(await ask({...previous,action:'verify',finished:true}))?.verified&&same(await current(),previous))
           await chrome.tabs.remove(tabId);
       }catch{}
     }
     if(result?.error)throw Error(result.error);
     return result;
   }catch(e){
     if(key&&!committing)await send({op:'cancelPlan',key}).catch(()=>{});
     if(signal.aborted&&!committing)throw Error('已取消准备，原队列和断点已保留');
     throw Error(label+' · '+e.message);
   }finally{releaseNotice?.()}
 };
})();

