
'use strict';
const $=id=>document.getElementById(id);
const {safe,defaults,naming,read,put,host}=PJD;
const visibility={siteEnabled:true,hoverEnabled:true,homePreview:true};
function switches(){
 for(const [id,k,title] of [['siteSwitch','siteEnabled','页面 PJD'],['hoverSwitch','hoverEnabled','列表预览'],['homeSwitch','homePreview','首页预览']]){
   const b=$(id);b.setAttribute('aria-pressed',String(visibility[k]));
   b.textContent=title+(visibility[k]?' · 开':' · 关');
   b.onclick=()=>put(k,!visibility[k]).catch(storageError);
 }
}
chrome.storage.onChanged.addListener((diff,area)=>{
 if(area!=='local')return;
 for(const k of Object.keys(visibility))if(diff[k])visibility[k]=diff[k].newValue!==false;
 switches();
});
function performanceLabel(j){
 if(!j.bytes||!j.elapsed)return '';
 const amount=j.bytes/1048576;
 return '　·　'+amount.toFixed(2)+' MiB　·　'+(j.elapsed/1000).toFixed(1)+' 秒　·　'+(amount*1000/j.elapsed).toFixed(2)+' MiB/s';
}
let opt={...defaults},sel=[],done={},queue=[],running=false,paused=false,stop=false,view='picks',root,db;
const guard=PJD.guard;
let initialized=false,unlockTimer;
function protection(h){
 clearTimeout(unlockTimer);
 $('protection').hidden=!h;
 if(h){
   stop=true;paused=false;
   const delay=h.until-Date.now();
   $('reason').textContent=guard.describe(h)+'。预览、收藏读取和下载均已停止。'+(delay>0?'最早可于 '+new Date(h.until).toLocaleString()+' 手动解除。':'请先自行确认网页已恢复。');
   $('resume').hidden=!!h.timed;
   if(h.timed)$('reason').textContent=guard.describe(h)+'。网站要求等待到 '+new Date(h.until).toLocaleString()+'，之后可手动重试。';
   $('resume').disabled=delay>0||!!h.local||!!h.stale;
   if(delay>0)unlockTimer=setTimeout(()=>protection(guard.hold),Math.min(delay+50,2147483647));
 }
 render();
}
$('resume').onclick=async()=>{
 try{await guard.resume();msg('已解除暂停。请手动继续未完成的任务。')}catch(e){msg(e.message)}
};
function storageError(e){
 msg(guard.live(e)?'本地存储操作未完成 · '+e.message:'PJD 已更新或停用，请重新打开下载管理器');
}
const msg=s=>$('tip').textContent=s;
function request(r){return new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
async function directory(){
 if(!window.showDirectoryPicker)throw Error('此浏览器不支持选择目录，请使用桌面 Chrome 或 Edge');
 const h=await showDirectoryPicker({id:'pjd',mode:'readwrite'});
 root=h;$('dir').textContent='📁 '+h.name+'　·　更换';msg('');
 if(db)await request(db.transaction('handles','readwrite').objectStore('handles').put(h,'target'));
}
$('dir').onclick=()=>directory().catch(e=>{if(e.name!=='AbortError')msg(e.message)});
const slots=n=>Math.max(1,Math.min(10,Math.trunc(Number(n))||defaults.threads));
function options(){
 return {namingVersion:3,imageVersion:3,format:$('format').value,layout:$('layout').value,rule:$('rule').value,threads:$('gentle').checked?opt.threads:slots($('threads').value),skip:$('skip').checked,gentle:$('gentle').checked};
}
function preview(){
   $('preset').value=$('rule').value;
   if(!$('preset').value)$('preset').value='';

 try{
   const p=naming(sel[0]||{id:'123456',title:'示例漫画',author:'示例作者'},options());
   $('preview').textContent='预览　'+(p.folder?p.folder+'/':'')+p.base+'.zip';
 }catch(e){$('preview').textContent=e.message}
}
function syncThreads(){
 $('threads').disabled=$('gentle').checked;
 $('threads').value=$('gentle').checked?1:opt.threads;
}
$('settings').oninput=e=>{if(e?.target===$('preset'))return;if(e?.target===$('gentle'))syncThreads();opt=options();preview();put('settings',opt).catch(storageError)};
$('preset').onchange=()=>{if($('preset').value){$('rule').value=$('preset').value;$('settings').oninput()}};
$('reset').onclick=()=>{$('rule').value=defaults.rule;$('settings').oninput()};
function node(tag,label,css){const n=document.createElement(tag);if(label)n.textContent=label;if(css)n.className=css;return n}
for(const [k,v] of Object.entries({id:'JM车牌',number:'纯数字',author:'作者',title:'标题',series:'原作',circle:'社团',event:'展会',group:'汉化组',language:'语言',tags:'其他标签',raw:'完整标题',index:'序号',date:'日期'})){
 const b=node('button',v);b.type='button';b.title='{'+k+'}';
 b.onclick=()=>{const i=$('rule');i.setRangeText('{'+k+'}',i.selectionStart,i.selectionEnd,'end');i.focus();$('settings').oninput()};
 $('tokens').append(b);
}
async function refresh(){
 const data=await PJD.storage('get',null);
 sel=Object.keys(data).filter(k=>k.startsWith('pick:')).map(k=>data[k]);
 done=Object.fromEntries(Object.entries(data).filter(([k])=>k.startsWith('done:')).map(([,v])=>[v.id,v]));
 if(data.lastUrl&&PJD.url(data.lastUrl)?.pathname.match(/^\/user\/[^/]+\/favorite\/albums\/?$/))document.querySelector('header a').href=data.lastUrl;
 preview();render();
}
chrome.storage.onChanged.addListener((d,area)=>{if(area==='local'&&Object.keys(d).some(k=>/^(pick:|done:|lastUrl)/.test(k)))refresh().catch(storageError)});
function tab(name){view=name;render()}
for(const id of ['picks','tasks','history'])$(id).onclick=()=>tab(id);
$('clear').onclick=()=>PJD.storage('remove',sel.map(i=>'pick:'+i.id)).catch(storageError);
function render(){
 const tasks=view==='tasks',picks=view==='picks';
 for(const s of ['picks','tasks','history'])$(s).classList.toggle('on',s===view);
 const items=view==='local'?[]:picks?sel:tasks?queue:Object.values(done).sort((a,b)=>b.time-a.time);
 $('clear').hidden=!picks||!sel.length;
 $('settings').disabled=running;
 $('pause').hidden=$('stop').hidden=!tasks||!running||stop;
 $('pause').textContent=paused?'继续':'暂停';
 $('retry').hidden=!tasks||running||!queue.some(j=>j.status==='error');
 $('start').disabled=!initialized||running||!!guard.hold;
 $('retry').disabled=!initialized||running||!!guard.hold;
 const remaining=queue.filter(j=>!['ok','skip'].includes(j.status));
 $('openHelp').hidden=running||!(tasks?remaining.length:picks&&sel.length);
 $('singleTab').textContent=tasks?'单标签继续下载 ('+remaining.length+')':'单标签批量下载 ('+sel.length+')';
 $('singleTab').disabled=$('openedOnly').disabled=!initialized||running||!!guard.hold;
 $('start').textContent=running?(paused?'已暂停':'正在下载…'):tasks&&remaining.length?'继续未完成任务 ('+remaining.length+')':'浏览器下载 ('+sel.length+')';
 $('summary').textContent=tasks?'完成 '+queue.filter(j=>j.status==='ok').length+' / '+queue.length+'　跳过 '+queue.filter(j=>j.status==='skip').length+'　失败 '+queue.filter(j=>j.status==='error').length:'共 '+items.length+' 部';
 const eta=PJD.eta.estimate(queue,tasks&&running&&!stop,tasks&&running&&paused);
 PJD.eta.show($('browserEta'),eta.total,true);
 const frag=document.createDocumentFragment();
 if(!items.length){const e=node('div',null,'empty');e.append(node('h2',picks?'还没有选择作品':tasks?'暂无任务':'暂无下载记录'),node('p',picks?'打开“我的最爱”，勾选封面左上角的方框。':'下载进度和结果会显示在这里。'));frag.append(e)}
 for(const j of items){
   const row=node('div',null,'row'),body=node('div');
   row.append(node('span','JM'+j.id,'num'),body);
   body.append(node('b',j.title),node('div',tasks?j.note+performanceLabel(j):picks?(j.author||'作者待确认')+(done[j.id]?'　·　已下载':''):j.path+'　·　'+new Date(j.time).toLocaleString()+performanceLabel(j),'sub '+(j.status==='error'?'bad':j.status==='ok'?'ok':'')));
   if(!running&&(picks||tasks&&!['ok','skip'].includes(j.status))&&/^\d+$/.test(j.id)){
     const link=node('a','打开作品 ↗','openBook');
     link.href=host+'/album/'+j.id;link.target='_blank';link.rel='noopener noreferrer';
     link.title='打开 JM'+j.id+' 的网站作品页';row.append(link);
   }
   if(tasks&&j.status==='active'){
     const time=node('div',null,'eta');body.append(time);PJD.eta.show(time,eta.parts.get(j));
     const p=node('progress');p.max=1;
     if(j.progress>0)p.value=j.progress;
     p.title=j.progress>0?Math.floor(j.progress*100)+'%':'等待首张图片';
     body.append(p);
   }
   if(!tasks){const b=node('button',picks?'移除':'忘记记录');b.onclick=()=>PJD.storage('remove',(picks?'pick:':'done:')+j.id).catch(storageError);row.append(b)}
   frag.append(row);
 }
 $('rows').replaceChildren(frag);
 PJD.localUI?.render();
}

let poll,revision=0;
let dedicatedDownload=false;
PJD.renderTabWarning=preparing=>{
 const el=$('keepTabs');
 const text=preparing?'正在准备本地下载清单，请勿关闭或刷新管理器和专用标签页。显示“后台下载中”后可退出 Chrome。':
   running&&!stop?(dedicatedDownload?
     (paused?'单标签下载已暂停':'单标签下载中')+'，请勿关闭或刷新专用标签页。可以切换标签页，整批成功后专用页会自动关闭。':
     '浏览器下载中，请保持 Chrome 运行。可以关闭管理器。'):'';
 if(el.textContent!==text)el.textContent=text;
 el.hidden=!text;
};
function watchProgress(){
 clearTimeout(poll);
 if(!running)return;
 const at=revision;
 poll=setTimeout(async()=>{
   try{
     const latest=await chrome.runtime.sendMessage({op:'pjd:command',command:'state'});
     if(at!==revision)return;
     if(!latest||latest.error)throw Error(latest?.error||'后台未响应，请检查下载任务');
     if(!latest.running&&!latest.queue){
       latest.queue=await read('queue',[]);
       if(at!==revision)return;
       for(const j of latest.queue)if(['wait','active'].includes(j.status)){
         j.status='stopped';j.note='后台已中断，可继续未完成任务';
       }
     }
     syncState(latest);
   }catch(e){if(at===revision){msg(e.message);if(guard.live(e))watchProgress()}}
 },3000);
}
function syncState(data){
 if(!data)return;
 if(data.error)throw Error(data.error);
 revision++;
 dedicatedDownload=!!data.singleTab;
 running=!!data.running;paused=!!data.paused;stop=!!data.stop;
 watchProgress();
 if(data.queue?.length)queue=data.queue;
 const active=queue.find(j=>j.status==='active');
 if(active&&running&&!paused&&!stop&&active.phaseAt){
   const seconds=Math.floor((Date.now()-active.phaseAt)/1000);
   msg('JM'+active.id+' · '+active.note+(seconds>=2?' · 已等待 '+seconds+' 秒':''));
 }else if(data.notice)msg(data.notice);
 render();
}
async function command(command,args){
 const reply=await chrome.runtime.sendMessage({op:'pjd:command',command,args});
 if(!reply)throw Error('未收到后台响应，请重新打开管理器');
 syncState(reply);
}
chrome.runtime.onMessage.addListener((m,s)=>{
 if(m.op==='pjd:progress'&&s.id===chrome.runtime.id&&s.url===chrome.runtime.getURL('background.html'))syncState(m.state);
});
async function begin(retryOnly=false,openedOnly=false,singleTab=false){
 if(running||guard.hold||!initialized)return;
 const release=PJD.protectManager?.();
 try{
   opt=options();naming({id:'1'},opt);
   const resume=view==='tasks'&&queue.some(j=>!['ok','skip'].includes(j.status));
   if(!resume&&!sel.length){msg('请先到收藏页勾选作品');return}
   if(!db)throw Error('无法访问本地目录记录，请重新打开管理器');
   if(!root)await directory();
   if(await root.requestPermission({mode:'readwrite'})!=='granted')throw Error('请重新选择可写的目录');
   await new Promise((resolve,reject)=>{
     const tx=db.transaction('handles','readwrite');
     tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('无法保存下载目录'));
     tx.objectStore('handles').put(root,'target');
   });
   guard.check();
   const next=resume?queue.map(j=>({...j})):sel.map((item,i)=>({...item,index:i+1,date:new Date().toLocaleDateString('sv-SE')}));
   const include=j=>retryOnly?j.status==='error':!['ok','skip'].includes(j.status);
   const ids=next.filter(j=>include(j)&&!(opt.skip&&done[j.id])).map(j=>j.id);
   const lookup=ids.length?await chrome.runtime.sendMessage({op:'pjd:downloadBooks',ids}):{books:{},issues:{}};
   if(!lookup?.books||!lookup?.issues)throw Error(lookup?.error||'无法检查已打开的作品页，请重新打开管理器');
   const {books,issues}=lookup;
   if(singleTab){
     const blocked=ids.find(id=>/403|401|429|登录|验证|拒绝/.test(issues[id]||''));
     if(blocked)throw Error('JM'+blocked+' · '+issues[blocked]+'。请先在网站确认访问正常，再手动继续。');
   }
   guard.check();
   if(openedOnly&&ids.length&&!ids.some(id=>books[id])){
     const problem=ids.find(id=>issues[id]);
     msg(problem?'JM'+problem+' · '+issues[problem]+'。请确认页面正常后再继续。':'请先点击列表中的“打开作品”，保留作品页后再继续。');
     return;
   }
   for(const j of next){
     if(!include(j))continue;
     if(!(opt.skip&&done[j.id])&&(issues[j.id]||(openedOnly&&!books[j.id]))){
       if(issues[j.id])Object.assign(j,{status:'error',note:'作品页 · '+issues[j.id]+'。未重复请求目录'});
       else if(!['error','stopped'].includes(j.status))Object.assign(j,{status:'stopped',note:'未打开作品页，本次未下载'});
       continue;
     }
     const skip=opt.skip&&done[j.id];
     Object.assign(j,{status:skip?'skip':'wait',note:skip?'已下载，已跳过':'等待下载',progress:0,count:0,total:0,bytes:0,elapsed:0});
   }
   if(!next.some(j=>j.status==='wait')){
     queue=next;tab('tasks');msg(Object.keys(issues).length?'请检查已打开的作品页，未重复请求目录。':'没有需要下载的作品。');await put('queue',queue);return;
   }
   msg('正在启动后台下载…');await command('start',{queue:next,opt,books,openedOnly,singleTab});tab('tasks');
 }catch(e){if(e.name!=='AbortError')msg(e.message)}
 finally{release?.()}
}
function launch(retryOnly,openedOnly=false,singleTab=false){
 return navigator.locks.request('PJD-download',{ifAvailable:true},lock=>lock?begin(retryOnly,openedOnly,singleTab):msg('另一管理器正在启动任务')).catch(storageError);
}
$('start').onclick=()=>launch(false);
$('singleTab').onclick=event=>event?.isTrusted&&launch(false,false,true);
$('openedOnly').onclick=()=>launch(false,true);
$('retry').onclick=()=>launch(true);
$('pause').onclick=()=>command(paused?'resume':'pause').catch(e=>msg(e.message));
$('stop').onclick=()=>command('stop').catch(e=>msg(e.message));


(async()=>{
 await guard.ready;
 PJD.bindWaits($);
 guard.bindAutoPause($('autoPause'),$('autoPauseHint'));
 guard.watch(protection);
 const initial=await PJD.storage('get',{siteEnabled:true,hoverEnabled:true,homePreview:null});
 Object.assign(visibility,initial);visibility.homePreview=initial.homePreview??initial.hoverEnabled;
 if(initial.homePreview==null)await put('homePreview',visibility.homePreview);
 switches();
 opt={...defaults,...await read('settings',{})};
 if(opt.format==='lossless')opt.format=opt.imageVersion?'compact':'smart';
 if(!['smart','compact','jpg','png'].includes(opt.format))opt.format='smart';
 opt.imageVersion=3;
 if((opt.namingVersion||0)<3&&opt.rule==='[{author}] {title}')opt.rule=defaults.rule;
 if(opt.rule===PJD.previousRule&&!opt.namingVersion)opt.rule=defaults.rule;
 delete opt.retry;opt.namingVersion=3;opt.threads=slots(opt.threads);
 await put('settings',opt);
 for(const k of ['rule','layout','threads','format'])$(k).value=opt[k];
 $('skip').checked=opt.skip;$('gentle').checked=opt.gentle!==false;syncThreads();
 queue=await read('queue',[]);
 if(queue.length&&queue.some(j=>['active','wait','stopped','error'].includes(j.status))){
   view='tasks';for(const j of queue)if(['active','wait'].includes(j.status)){j.status='stopped';j.note='上次中断，继续时从本部开头重试'}
 }
 await refresh();
 try{const r=indexedDB.open('PJD',1);r.onupgradeneeded=()=>r.result.createObjectStore('handles');db=await request(r);
 const saved=await request(db.transaction('handles').objectStore('handles').get('target')); if(!root&&saved)root=saved;
 if(root)$('dir').textContent='📁 '+root.name+'　·　更换'}catch{msg('无法打开目录记录，请检查浏览器的本地存储权限。')}
 try{await command('state');if(running)view='tasks'}
 catch(e){msg(e.message)}
 initialized=true;render();
})().catch(storageError);

