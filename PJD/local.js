'use strict';
(()=>{
 const hostName='com.pjd.local',permission={permissions:['nativeMessaging']};
 const startHint='下次点击「本地任务」即可重新启动。';
 let lastPreparation='',preparation=null,stageText='',handoff=false;
 let state=null,notice='',busy=false,connecting=false,timer;
 // A manager opened before an optional permission grant can have old runtime bindings.
 // Only a user-initiated, read-only connect may be repeated. Never replay a queue mutation.
 let link;
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const usable=rt=>typeof rt?.sendNativeMessage==='function'||typeof rt?.connectNative==='function';
 function activeRuntime(){
   if(usable(chrome.runtime))return chrome.runtime;
   const fresh=link?.contentWindow?.chrome?.runtime;
   return usable(fresh)?fresh:null;
 }
 function freshPage(){
   link?.remove();
   const frame=document.createElement('iframe');
   link=frame;frame.hidden=true;frame.src=chrome.runtime.getURL('native-link.html');
   return new Promise(resolve=>{
     const finish=()=>{clearTimeout(timer);frame.onload=frame.onerror=null;resolve()};
     const timer=setTimeout(finish,1800);
     frame.onload=frame.onerror=finish;
     document.body.append(frame);
   });
 }
 async function nativeRuntime(){
   const rt=activeRuntime();
   if(rt)return rt;
   if(!await chrome.permissions.contains(permission))throw Error('未授权本机通信，请点击「启动并连接」并允许访问。');
   for(const ms of [40,100,200]){
     await sleep(ms);
     const ready=activeRuntime();
     if(ready)return ready;
   }
   await freshPage();
   const ready=activeRuntime();
   if(!ready)throw Error('Chrome 已授权，但本机通信接口尚未就绪。请重新打开 PJD 下载管理器。');
   return ready;
 }
 function sendOnce(rt,msg){
   if(typeof rt.sendNativeMessage==='function')return rt.sendNativeMessage(hostName,msg);
   // The installed host takes one message, replies once and exits.
   return new Promise((resolve,reject)=>{
     const port=rt.connectNative(hostName);
     function finish(error,value){
       if(done)return;
       done=true;clearTimeout(timer);
       if(error)reject(error);else resolve(value);
       port.disconnect();
     }
     let done=false;
     const timer=msg.op==='folder'?null:setTimeout(()=>finish(Error('本机通信超时')),30000);
     port.onDisconnect.addListener(()=>finish(Error(rt.lastError?.message||'本机通信已断开')));
     port.onMessage.addListener(value=>finish(null,value));
     try{port.postMessage(msg)}catch(e){finish(e)}
   });
 }
 function connectionError(e){
   const s=String(e?.message||'');
   if(/host not found|host name is not registered/i.test(s))return '找不到 PJD 本机组件，请运行 PJD-Service 中的 Install.cmd 修复注册。';
   if(/forbidden|not allowed|access denied|permission|未授权/i.test(s))return 'Chrome 未允许本机通信，请检查 PJD 授权和浏览器策略。';
   if(/context invalidated/i.test(s))return 'PJD 已更新，请重新打开下载管理器。';
   return '';
 }
 async function exchange(msg){
   const connecting=msg.op==='connect';
   const attempts=connecting?3:1;
   for(let i=0;i<attempts;i++){
     if(i){
       $('localState').textContent='正在重新连接本机服务（'+(i+1)+' / '+attempts+'）…';
       await sleep(i===1?350:900);
     }
     try{
       const rt=await nativeRuntime();
       const reply=await sendOnce(rt,msg);
       if(!reply)throw Error('本机组件没有返回结果');
       if(reply.offline&&i+1<attempts)continue;
       return reply;
     }catch(e){
       const reason=connectionError(e);
       if(reason)throw Error(reason);
       if(i+1===attempts){
         if(!connecting&&msg.op!=='status')throw Error('未收到操作确认，请重新连接并核对任务状态，避免重复提交。');
         throw Error((connecting?'连接失败，已尝试 3 次。':'连接中断。')+(e?.message||'请检查本机服务。'));
       }
     }
   }
 }


 function draw(){
   PJD.renderTabWarning?.(!!preparation);
   const visible=view==='local';
   $('managerMain').classList.toggle('nativeMode',visible);
   $('nativeView').classList.toggle('on',visible);
   $('nativePane').hidden=!visible;
   $('localInvite').hidden=running||view!=='picks'||!sel.length;
   clearTimeout(timer);
   if(!visible)return;
   const jobs=state?.jobs||[],live=!!state?.running;
   const complete=jobs.filter(j=>j.status==='ok').length;
   const remaining=jobs.length-complete,delay=(state?.until||0)-Date.now();
   const closed=!!state?.autoExited,closing=!!state?.closing;
   const available=!!state&&!closed;
   const blocked=busy||!available||live||running||!initialized||!!guard.hold||delay>0;
   const useChrome=$('localSession').checked;
   $('localSession').disabled=busy||live||!available;
   $('sessionHint').textContent=useChrome?'提交或继续时打开一个可见的 JM 标签页，依次读取目录和章节。准备期间请勿关闭或刷新管理器和专用页。专用页如显示“启用关页确认”，请点一下。交接成功后专用页会自动关闭。':'本地服务直接读取公开作品，不使用浏览器会话。';
   $('sessionProgress').hidden=!preparation;
   $('sessionStage').textContent=stageText;
   $('cancelPrepare').disabled=!preparation||handoff;
   $('localState').textContent=preparation?'正在读取专用标签页，请保留管理器和专用页':connecting?'正在启动并连接本地服务…':closed?'本批全部完成，服务已自动退出　·　完成 '+complete+' / '+jobs.length:state?('已连接　·　'+(lastPreparation?'请查看本次清单提示':closing?'本批已完成，服务即将退出':state.message)+(jobs.length?'　·　完成 '+complete+' / '+jobs.length:'')):busy?'正在连接本机服务…':'尚未连接本机服务';
   $('localPath').textContent=state?'保存到 '+state.dest:'首次使用时，请在 Chrome 提示中允许本机通信。';
   $('localConnect').textContent=available?'刷新':'启动并连接';
   $('localConnect').disabled=busy;
   $('localAutoExit').checked=!!state?.autoExit;
   $('localAutoExit').disabled=busy||!available||typeof state.autoExit!=='boolean';
   $('localExitHint').textContent=closed?'点击「启动并连接」可再次使用本地服务。':
     state&&typeof state.autoExit!=='boolean'?'请退出旧服务并重新连接以启用此选项。':
     closing?'取消勾选可保留服务。':'仅退出本地服务，保留 Chrome。暂停或失败时保持运行。';
   $('localSubmit').textContent='提交已选 ('+sel.length+')';
   $('localSubmit').disabled=blocked||!sel.length||!!remaining;
   $('localSubmit').hidden=!!remaining;
   $('localPause').hidden=!live;
   $('localPause').disabled=busy;
   $('localResume').hidden=!remaining||live;
   $('localResume').disabled=blocked;
   $('localFolder').disabled=!available||busy||live||closing||!!remaining;
   $('localClear').hidden=!jobs.length||live||closed;
   $('localExit').hidden=!available||live;
   $('localExit').disabled=$('localClear').disabled=busy;
   const fault=lastPreparation||live?null:state?.lastFailure;
   $('localFailure').hidden=!fault||!!preparation||!!notice;
   $('localFailure').textContent=fault?('历史记录 · '+(fault.at?new Date(fault.at).toLocaleString()+' · ':'')+fault.reason+(fault.access?'。若 Chrome 可正常阅读，可勾选登录状态并手动继续。若图片请求被拒绝，请先确认访问权限。':'')):'';
   $('localBrowser').hidden=!!preparation||!fault?.access||delay>0||!!guard.hold||live||running||!sel.length;
   $('localBrowser').disabled=busy;
   $('localNote').textContent=preparation?'':notice||lastPreparation||(delay>0?(state.waitReason||'旧版保留的等待，具体原因未知')+'。剩余 '+Math.ceil(delay/1000)+' 秒，'+new Date(state.until).toLocaleTimeString()+' 后可手动操作。':running?'请先结束浏览器下载任务。':guard.hold?'插件处于保护暂停状态。':remaining&&!live?'继续将核对已保存页。清理本批会删除未完成作品的断点。':'');
   const eta=PJD.eta.estimate(jobs,live&&!state?.stopping);
   PJD.eta.show($('localEta'),eta.total,true);
   const rows=document.createDocumentFragment();
   if(!jobs.length){
     const empty=node('div',null,'empty');
     empty.append(node('h2',sel.length?'已选择 '+sel.length+' 部作品':'暂无本地任务'),node('p',preparation?'全部清单交接后开始下载图片。':lastPreparation?'本次尚未确认启动下载，请查看上方提示。':sel.length?'确认目录与下载设置后，点击「提交已选」。':'请先在收藏页勾选需要下载的作品。'));
     rows.append(empty);
   }
   for(const j of jobs){
     const row=node('div',null,'row'),body=node('div');
     const label={wait:'等待中',active:'下载中',ok:'已完成',error:'未完成',paused:'已暂停'}[j.status];
     row.append(node('span','JM'+j.id,'num'),body);
     body.append(node('b',j.title||'JM'+j.id),node('div',label+' · '+j.count+(j.total?' / '+j.total:'')+' 页　'+j.note,'sub '+(j.status==='error'?'bad':j.status==='ok'?'ok':'')));
     if(eta.parts.has(j)){const time=node('div',null,'eta');body.append(time);PJD.eta.show(time,eta.parts.get(j))}
     if(j.total){const bar=node('progress');bar.max=j.total;bar.value=j.count;body.append(bar)}
     rows.append(row);
   }
   $('localRows').replaceChildren(rows);
   if(!busy&&(live||closing)&&!document.hidden)timer=setTimeout(()=>call('status'),closing?650:1800);
   else if(!busy&&delay>0)timer=setTimeout(draw,Math.min(1000,delay+50));
 }
 async function historySync(){
   const finished=state.jobs.filter(j=>j.status==='ok'&&j.time);
   if(!finished.length)return;
   const last=await read('localHistoryTime',{}),batch={};
   for(const j of finished){
     if((last[j.id]||0)>=j.time)continue;
     if((done[j.id]?.time||0)<j.time)batch['done:'+j.id]={id:j.id,title:j.title,author:j.author,time:j.time,path:j.path,bytes:j.bytes};
     last[j.id]=j.time;
   }
   if(Object.keys(batch).length)await PJD.storage('set',{...batch,localHistoryTime:last});
 }
 async function call(op,connect=false,enabled){
   if(busy)return;
   const release=['submit','resume'].includes(op)?PJD.protectManager?.():null;
   if(['submit','resume','clear'].includes(op))lastPreparation='';
   busy=true;connecting=connect;notice='';draw();
   try{
     if(connect&&!await chrome.permissions.request(permission)){notice='未授权本机通信，仍可使用浏览器下载。';state=null;return}
     const msg={op:connect?'connect':op};
     if(op==='autoExit')msg.enabled=enabled;
     if(op==='submit'||op==='resume'){
       guard.check();
       if(running||!initialized)throw Error('管理器忙，请稍后再试。');
       if(op==='submit'){
         const opt=options();naming({id:'1'},opt);
         msg.items=sel.map(({id,title,author})=>({id:String(id),title:(title||'').slice(0,180),author:(author||'').slice(0,80)}));
         msg.known=msg.items.map(i=>i.id).filter(id=>done[id]);
         msg.opt={...opt,waits:{...guard.waits}};
       }
     }
     let r;
     if((op==='submit'||op==='resume')&&$('localSession').checked){
       if(!['2.0.5','2.0.6','2.0.7','2.0.8','2.0.9','2.0.10'].includes(state?.version))throw Error('请先退出旧版本服务并重新连接。');
       preparation=new AbortController();stageText='核对待下载作品';handoff=false;draw();
       const items=op==='submit'?msg.items:state.jobs.filter(j=>j.status!=='ok');
       r=await PJD.prepareChrome(msg,items,exchange,preparation.signal,(text,final=false)=>{
         stageText=text;handoff=final;draw();
       });
     }else try{r=await exchange(msg)}
     catch(e){state=null;notice=e.message;return}
     if(r?.error){
       notice=r.error;
       if(r.offline||/Start\.cmd|本地消息异常/.test(notice))state=null;
       return;
     }
     if(r?.exited){state=null;notice='服务已退出。'+startHint;return}
     if(!['2.0.0','2.0.1','2.0.2','2.0.3','2.0.4','2.0.5','2.0.6','2.0.7','2.0.8','2.0.9','2.0.10'].includes(r?.version)||!Array.isArray(r.jobs)){state=null;notice='服务版本不匹配，请更新本地服务。';return}
     state=r;
     if(r.running)lastPreparation='';
     await historySync();
   }catch(e){
     notice=e.message;
     if(preparation){
       const prefix=preparation.signal.aborted?'':handoff?'本次交接未确认 · ':'本次准备失败 · ';
       lastPreparation=notice=prefix+notice;
     }
   }
   finally{release?.();busy=false;connecting=false;preparation=null;stageText='';handoff=false;draw()}
 }
 $('cancelPrepare').onclick=e=>{if(e.isTrusted&&!handoff)preparation?.abort()};
 $('localSession').onchange=()=>draw();
 $('localBrowser').onclick=e=>{
   if(!e.isTrusted||busy||$('localBrowser').hidden)return;
   tab('picks');
   msg('请核对已选择的作品和浏览器保存目录。浏览器模式独立下载，不继承本地断点。');
 };
 $('localAutoExit').onchange=e=>{
   if(!e.isTrusted||e.currentTarget.disabled||busy){draw();return}
   return call('autoExit',false,e.currentTarget.checked);
 };
 function connect(e){if(e.isTrusted){tab('local');return call('status',true)}}
 $('nativeView').onclick=$('nativeQuick').onclick=$('localConnect').onclick=connect;
 for(const op of ['submit','pause','resume','clear','folder','exit']){
   $('local'+op[0].toUpperCase()+op.slice(1)).onclick=e=>{
     if(!e.isTrusted||e.currentTarget.disabled)return;
     if(op==='clear'&&!confirm('移除本批任务并删除未完成作品的断点？已保存的 ZIP 和下载历史将保留。'))return;
     return call(op);
   };
 }
 document.addEventListener('visibilitychange',()=>{if(view==='local'&&!document.hidden&&state&&!state.autoExited)call('status')});
 PJD.localUI={render:draw};
 draw();
})();

