'use strict';
const {safe,naming,put,host,guard}=PJD;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let opt,queue=[],root,running=false,paused=false,stop=false,notice='',lastReport=0;
let controller=null,batch=null,pausedAt=0,pausedTime=0;
function activeTime(){return (pausedAt||performance.now())-pausedTime}
function phase(j,note){
 if(j.note===note)return;
 j.note=note;j.phaseAt=Date.now();render(true);
}
const readers=new Map();
function snapshot(){
 const now=activeTime();
 return {queue:queue.map(j=>j.status==='active'&&j.lastPage?{...j,sincePage:Math.max(0,now-j.lastPage)}:j),running,paused,stop,notice,singleTab:!!batch};
}
function render(force=false){
 const now=Date.now();
 if(!force&&now-lastReport<350)return;
 lastReport=now;
 chrome.runtime.sendMessage({op:'pjd:progress',state:snapshot()}).catch(()=>{});
}
function shutdown(reason){
 stop=true;paused=false;notice=reason;
 controller?.abort();
 for(const r of [...readers.values()])r.close(Error(reason));
 render(true);
}
guard.watch(h=>{if(h&&running)shutdown(h.reason)});
const persist=()=>put('queue',queue);
function check(){guard.check();if(stop)throw Error('已停止')}
async function gate(){while(paused&&!stop)await sleep(180);check()}
async function permit(kind){
 for(;;){
   await gate();await guard.permit(kind,()=>!stop);check();
   if(!paused)return;
 }
}
function destination(){
 return new Promise((resolve,reject)=>{
   const open=indexedDB.open('PJD',1);
   open.onerror=()=>reject(open.error);
   open.onsuccess=()=>{
     const db=open.result;
     try{
       const req=db.transaction('handles').objectStore('handles').get('target');
       req.onsuccess=()=>resolve(req.result);
       req.onerror=()=>reject(req.error);
     }catch(e){reject(e)}finally{db.close()}
   };
 });
}
// This mode is explicitly selected in the manager. One job owns one tab,
// and a work must finish before we request the next directory.
async function batchDirectory(id){
 const current=batch;
 async function step(name,tabId){
   await gate();
   const result=await chrome.runtime.sendMessage({op:'pjd:batchTab',step:name,id,tabId,
     owner:current.owner,previous:current.previous});
   check();
   if(result?.denied)return guard.block(result.error,null,'批量读取作品目录');
   if(!result||result.error)throw Error(result?.error||'批量读取目录失败');
   return result;
 }
 const {tabId}=await step('open');
 const deadline=Date.now()+60000;
 let misses=0;
 while(Date.now()<deadline){
   const status=await step('read',tabId);
   if(status.missing&&++misses>=5)throw Error('专用页暂时无法读取，请确认网页已正常加载');
   if(!status.waiting){
     if(!status.book||!status.previous)throw Error('未获取到作品目录');
     current.previous=status.previous;
     return status.book;
   }
   await sleep(400);
 }
 throw Error('作品页载入超时，请检查专用标签页');
}
async function album(id,book,openedOnly){
 await gate();
 if(book){
   if(book.id!==id||!book.chapters?.length||book.chapters.some(c=>!/^\d+$/.test(c.id)))throw Error('已打开的作品目录不匹配');
   return book;
 }
 if(openedOnly)throw Error('未找到已打开的作品目录，未请求网站');
 await permit('album');
 if(batch)return batchDirectory(id);
 const cancel=new AbortController(),signal=controller.signal;
 const abort=()=>cancel.abort();
 signal.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(abort,45000);
 try{
   check();
   const res=await fetch(host+'/album/'+id,{credentials:'include',signal:cancel.signal});
   const doc=await guard.response(res,'后台读取作品');
   check();
   if(PJD.idOf(res.url)!==id)throw Error('作品地址不匹配');
   return PJD.album(doc,{id});
 }catch(e){
   if(cancel.signal.aborted&&!stop)throw Error('读取作品超时，请稍后手动重试');
   if(e.denied){
     e.albumDenied=true;
     e.message='读取作品目录 · '+(e.reason||e.message)+'。请确认网站恢复后，手动选择“单标签继续下载”。';
   }
   throw e;
 }finally{clearTimeout(timer);signal.removeEventListener('abort',abort)}
}
// A private port binds one reader to one chapter.
// No site script can issue download commands or receive the folder handle.
chrome.runtime.onConnect.addListener(port=>{
 const session=readers.get(port.name);
 const sender=port.sender;
 if(session?.dedicated&&(!sender?.tab||sender.frameId!==0||
    (session.expected!=null&&session.expected!==sender.tab.id)))return;
 if(!session||sender?.id!==chrome.runtime.id||PJD.idOf(sender.url,'photo')!==session.id)return;
 session.attach(port);
});
async function chapter(id,fn,report){
 if(!/^\d+$/.test(id))throw Error('章节编号无效');
 await permit('reader');check();
 const token='pjd-'+crypto.randomUUID();
 const dedicated=batch;
 const frame=dedicated?null:document.createElement('iframe');
 if(frame){
   frame.width='1200';frame.height='1200';
   frame.setAttribute('sandbox','allow-scripts allow-same-origin');
   frame.setAttribute('allow',"autoplay 'none'; camera 'none'; microphone 'none'");
 }
 let port=null,serial=0,waiting=null,timer,closed=false,connected,failed;
 const ready=new Promise((ok,no)=>{connected=ok;failed=no});
 function close(error=Error('后台阅读页已关闭')){
   if(closed)return;
   closed=true;clearTimeout(timer);readers.delete(token);
   failed(error);waiting?.reject(error);waiting=null;
   try{port?.disconnect()}catch{}
   frame?.remove();
 }
 function attach(p){
   if(port||closed)return;
   port=p;
   p.onDisconnect.addListener(()=>{
     const detail=chrome.runtime.lastError?.message;
     close(Error(detail||'后台阅读页连接中断，请检查网站或登录状态'));
   });
   p.onMessage.addListener(m=>{
     if(!waiting||m.seq!==waiting.seq)return;
     if(m.stage){report(m.stage);return}
     clearTimeout(timer);
     const {resolve,reject}=waiting;waiting=null;
     if(m.error)reject(Object.assign(Error(m.error),{denied:m.denied}));
     else resolve(m.value);
   });
   clearTimeout(timer);connected();
 }
 async function ask(op,index){
   if(op==='page')await permit('page');
   check();if(closed)throw Error('后台阅读页连接中断');
   return new Promise((resolve,reject)=>{
     const seq=++serial;
     waiting={seq,resolve,reject};
     timer=setTimeout(()=>close(Error('后台读取超时，请检查登录和网站状态')),90000);
     port.postMessage({seq,op,index,format:opt.format,owner:dedicated?.owner});
   });
 }
 readers.set(token,{id,attach,close,dedicated:!!dedicated,expected:dedicated?.previous?.tabId});
 try{
   timer=setTimeout(()=>close(Error(dedicated?'专用阅读页未连接，请检查登录、网站验证或页面跳转':'后台阅读页未连接，请检查网站或登录状态')),30000);
   let tabId;
   if(dedicated){
     report('正在专用标签页载入正文');
     const open=async()=>{
       const r=await chrome.runtime.sendMessage({op:'pjd:batchTab',step:'open',id,
         readerToken:token,owner:dedicated.owner,previous:dedicated.previous});
       check();
       if(r?.denied)return guard.block(r.error,null,'批量读取正文');
       if(!Number.isInteger(r?.tabId))throw Error(r?.error||'无法打开专用阅读页');
       return r.tabId;
     };
     const result=await Promise.all([ready,open()]);
     tabId=result[1];
     if(port.sender.tab.id!==tabId)throw Error('专用阅读页不匹配，已停止');
   }else{
     frame.src=host+'/photo/'+id+'#'+token;
     document.body.append(frame);
     await ready;
   }
   report('正在核对页码');
   const end=Date.now()+60000;
   let info;
   do{
     await gate();info=await ask('info');
     if(!info.wait){
       if(dedicated){
         if(!info.document?.key||info.document.id!==id||PJD.idOf(info.document.url,'photo')!==id)
           throw Error('阅读页已变化，已停止');
         dedicated.previous={...info.document,tabId};
       }
       return await fn(info,ask);
     }
     if(info.reason)report(info.reason);
     await sleep(350);
   }while(Date.now()<end);
   throw Error(info.reason||'阅读页加载超时或结构无法识别');
 }finally{close()}
}

let nextFile=Promise.resolve();
async function output(item){
 const {folder,base}=naming(item,opt);
 const dir=folder?await root.getDirectoryHandle(folder,{create:true}):root;
 const allocate=async()=>{
   for(let i=0;i<10000;i++){
     const name=base+(i?' ('+i+')':'')+'.zip';
     try{await dir.getFileHandle(name);continue}catch(e){if(e.name!=='NotFoundError')throw e}
     return {dir,name,handle:await dir.getFileHandle(name,{create:true}),path:[root.name,folder,name].filter(Boolean).join('/')};
   }
   throw Error('同名文件过多');
 };
 const p=nextFile.then(allocate);nextFile=p.catch(()=>{});return p;
}
async function download(j,book,openedOnly){
 const started=activeTime();j.count=0;j.total=0;j.bytes=0;j.elapsed=0;j.pngFallback=false;
 j.status='active';j.note=batch&&!book?'正在专用标签页读取目录…':'正在读取章节…';j.progress=0;j.phaseAt=Date.now();render(true);
 const data=await album(j.id,book,openedOnly);
 j.title=data.title||j.title;j.author=data.author||j.author;
 const chapters=data.chapters;
 if(!chapters.length)throw Error('未找到章节');
 let file,writer,zip,committed=false,written=0;
 const expected=data.expectedPages;j.total=expected||0;
 try{
   for(const [ci,c] of chapters.entries()){
     let prefixNote='章节 '+(ci+1)+' / '+chapters.length;
     const report=step=>phase(j,prefixNote+'　·　'+step);
     report('准备阅读页');
     const prefix=chapters.length===1?'':String(ci+1).padStart(3,'0')+' '+safe(c.label||'第'+(ci+1)+'话',65)+'/';
     await chapter(c.id,async({count},ask)=>{
       if(!expected&&ci===chapters.length-1)j.total=written+count;
       if(!count)throw Error('未找到图片');
       if(expected&&chapters.length===1&&count!==expected)throw Error('阅读页 '+count+' 页，与作品标注 '+expected+' 页不一致，已停止');
       for(let i=0;i<count;i++){
         await gate();
         prefixNote='章节 '+(ci+1)+' / '+chapters.length+'　·　第 '+(i+1)+' / '+count+' 页';
         report('等待读取');
         const {data}=await ask('page',i);check();
         let bytes;
         if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(data);
         else{
           const raw=atob(data);bytes=new Uint8Array(raw.length);
           for(let k=0;k<raw.length;k++)bytes[k]=raw.charCodeAt(k);
         }
         const head=String.fromCharCode(...bytes.subarray(0,12));
         const ext=head.startsWith('\xff\xd8\xff')?'jpg':head.startsWith('\x89PNG\r\n\x1a\n')?'png':head.startsWith('RIFF')&&head.endsWith('WEBP')?'webp':'';
         if(!ext)throw Error('画面格式异常');
         if(ext==='png'&&opt.format==='lossless')j.pngFallback=true;
         report('写入 ZIP');
         if(!file){file=await output(j);writer=await file.handle.createWritable();zip=new ZipWriter(writer)}
         check();await zip.add(prefix+String(i+1).padStart(5,'0')+'.'+ext,bytes);
         j.bytes=zip.pos;j.elapsed=Math.max(1,activeTime()-started);
         j.lastPage=activeTime();j.count=++written;j.progress=j.total?written/j.total:(ci+(i+1)/count)/chapters.length;
         render();
       }
     },report);
   }
   await gate();
   if(expected&&written!==expected)throw Error('已读取 '+written+' 页，与作品标注 '+expected+' 页不一致，已停止');
   check();phase(j,'正在保存 ZIP…');await zip.finish();committed=true;
   j.bytes=zip.pos;j.elapsed=Math.max(1,activeTime()-started);
   j.path=file.path;j.time=Date.now();j.status='ok';j.note=file.path+'　·　'+written+' 页'+(expected?'（页数已核对）':'（站点未标注总页数）')+(j.pngFallback?' · 部分页使用 PNG':'');
   try{await put('done:'+j.id,{id:j.id,title:j.title,author:j.author,path:j.path,time:j.time,bytes:j.bytes,elapsed:j.elapsed})}catch{j.note+='（记录保存失败）'}
 }finally{
   if(!committed&&file){
     try{await writer?.abort()}catch{}
     try{const f=await file.dir.getFileHandle(file.name);if(await file.handle.isSameEntry(f)&&(await f.getFile()).size===0)await file.dir.removeEntry(file.name)}catch{}
   }
 }
}

async function run(jobs,books,openedOnly){
 const releaseNotice=batch?PJD.watchTabNotice?.('browser',batch.owner,()=>batch?.previous?.tabId):null;
 async function worker(){
   while(jobs.length&&!stop){
     const j=jobs.shift();
     try{await download(j,books[j.id],openedOnly)}
     catch(e){
       j.status=e.albumDenied||!stop?'error':'stopped';
       j.note=e.albumDenied?e.message:guard.hold?.reason||(stop?'已停止':e.message);
       if(batch||e.denied||opt.gentle||/登录|验证|超时|保护状态|无法确认|不允许嵌入|连接中断|权限/.test(e.message))shutdown(j.note);
     }
     try{await persist()}catch(e){shutdown('任务状态保存失败 · '+e.message)}
     render(true);
   }
 }
 try{
   const n=(batch||opt.gentle)?1:Math.max(1,Math.min(10,Number(opt.threads)||1));
   await Promise.all(Array.from({length:Math.min(n,jobs.length)},worker));
   for(const j of jobs){j.status='stopped';j.note='已停止'}
   await persist();
   if(!stop)notice='本批次已结束，请查看任务结果。';
   const last=batch?.previous;
   if(!stop&&!guard.hold&&last?.photo&&queue.every(j=>['ok','skip'].includes(j.status))){
     const closed=await chrome.runtime.sendMessage({op:'pjd:batchTab',step:'close',id:last.id,
       tabId:last.tabId,previous:last,owner:batch.owner}).catch(()=>null);
     if(!closed?.closed)notice='下载完成，未能确认专用页归属，已保留该页。';
   }
 }catch(e){notice=e.message}
 finally{
   releaseNotice?.();
   running=false;paused=false;root=null;controller=null;batch=null;
   render(true);idle();
 }
}
function idle(){
 chrome.runtime.sendMessage({op:'pjd:command',command:'idle'}).catch(()=>{});
}
async function start(args){
 if(running)throw Error('已有后台任务在运行');
 await guard.ready;guard.check();
 const folder=await destination();
 if(!folder||await folder.queryPermission({mode:'readwrite'})!=='granted')throw Error('后台无法写入，请重新选择并授权保存目录');
 if(!Array.isArray(args.queue)||!args.queue.length||args.queue.some(j=>!/^\d+$/.test(j.id)))throw Error('队列数据无效');
 root=folder;opt=args.opt;queue=args.queue;
 const jobs=[],seen=new Set();
 for(const item of queue){
   if(item.status!=='wait')continue;
   if(seen.has(item.id)){item.status='skip';item.note='本批次重复编号，已跳过';continue}
   seen.add(item.id);jobs.push(item);
 }
 if(!jobs.length)throw Error('没有待下载的作品');
 guard.check();await persist();guard.check();
 batch=args.singleTab===true&&!args.openedOnly?{owner:crypto.randomUUID(),previous:null}:null;
 running=true;stop=paused=false;pausedAt=pausedTime=0;
 notice=batch?'单标签批量下载中。请保留专用标签页，可切到其他页面。':'已在后台运行，可关闭管理器。';
 controller=new AbortController();render(true);run(jobs,args.books||{},!!args.openedOnly);
 return snapshot();
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m.op!=='pjd:run'||s.id!==chrome.runtime.id||s.tab)return;
 if(m.command==='start'){
   start(m.args).then(reply,e=>{reply({error:e.message});if(!running)idle()});return true;
 }
 if(running){
   if(m.command==='stop')shutdown('已停止，可手动继续未完成作品。');
   if(m.command==='pause'||m.command==='resume'){
     if(!paused&&m.command==='pause')pausedAt=performance.now();
     if(paused&&m.command==='resume'){pausedTime+=performance.now()-pausedAt;pausedAt=0}
     paused=m.command==='pause';notice=paused?'已暂停，当前页面处理完毕后生效。':'已继续后台下载。';render(true);
   }
 }
 reply(snapshot());
});
