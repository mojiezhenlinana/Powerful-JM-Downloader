const vm=require('vm'),fs=require('fs'),assert=require('assert/strict'),crypto=require('crypto');
const src=f=>fs.readFileSync((require('path').resolve(__dirname,'../PJD'))+'/'+f,'utf8');
const event=()=>{let a=new Set;return {addListener:f=>a.add(f),removeListener:f=>a.delete(f),emit(...args){for(const f of a)f(...args)},count:()=>a.size}};
const id='PJD',host='https://18comic.vip/';
for(const mode of ['browser','local'])for(const kind of ['album','photo'])for(const state of ['ok','otherTab','otherOwner','iframe','gone']){
 const owner=crypto.randomUUID(),key=crypto.randomUUID(),banners=new Set,hide=event(),onConnect=event();
 const loc=new URL(host+kind+'/45#pjd-'+(mode==='local'?'catalog-':'')+key);
 const app={URL,chrome:{runtime:{id,onConnect}}};vm.createContext(app);
 for(const f of ['common.js','tab-notice.js'])vm.runInContext(src(f),app);
 const done=app.PJD.watchTabNotice(mode,owner,()=>state==='otherTab'?15:13);let disconnects=0;
 const runtime={id,onMessage:event(),connect({name}){
   const onDisconnect=event(),onMessage=event();
   const disconnect=()=>{disconnects++;onDisconnect.emit()};
   queueMicrotask(()=>onConnect.emit({name,sender:{id,url:loc.href,tab:{id:13},frameId:0},onDisconnect,disconnect,postMessage:m=>onMessage.emit(m)}));
   return {onMessage,onDisconnect,disconnect};
 }};
 const page={URL,crypto,chrome:{runtime},location:loc,addEventListener:(k,f)=>hide.addListener(f),
 document:{documentElement:{append:b=>banners.add(b)},createElement:()=>({setAttribute(){},style:{},remove(){banners.delete(this)}})}};
 page.window=page;page.top=state==='iframe'?{}:page;
 vm.createContext(page);for(const f of ['common.js','download-book.js'])vm.runInContext(src(f),page);
 assert.equal(banners.size,0);
 page.PJD.showTabNotice?.(mode,state==='otherOwner'?key:owner);
 page.PJD.showTabNotice?.(mode,owner);
 queueMicrotask(()=>{
   assert.equal(banners.size,['ok','gone'].includes(state)?1:0);
   if(banners.size){
    const [b]=banners;assert.match(b.textContent,/请勿关闭或刷新/);assert.match(b.textContent,mode==='browser'?/整批成功/:/管理器/);
    assert.match(b.style.cssText,/pointer-events:none/);
   }
   if(state==='gone')hide.emit();
   done();assert.equal(onConnect.count(),0);assert.equal(banners.size,0);
 });
}
const m=src('manager.js'),box={},ctx={PJD:{},$:()=>box,running:true,paused:false,stop:false,dedicatedDownload:false};
vm.runInNewContext(m.slice(m.indexOf('PJD.renderTabWarning='),m.indexOf('function watchProgress')),ctx);
const show=ctx.PJD.renderTabWarning;
show(false);assert.match(box.textContent,/保持 Chrome/);assert.doesNotMatch(box.textContent,/专用/);
ctx.dedicatedDownload=true;show(false);assert.match(box.textContent,/请勿关闭或刷新专用/);
ctx.paused=true;show(false);assert.match(box.textContent,/暂停/);
ctx.stop=true;show(false);assert(box.hidden);
ctx.running=false;show(true);assert.match(box.textContent,/管理器和专用/);
show(false);assert(box.hidden);
setImmediate(()=>console.log('PASS 20 tab banner cases and 6 manager states, ownership, pause, release, pagehide and frame exclusion'));
