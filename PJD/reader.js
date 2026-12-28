
(()=>{
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const fail=s=>{throw Error(s)};
 const path=location.pathname.match(/^\/(photo)\/(\d+)(?:\/|$)/);
 const dedicated=window===window.top;
 if(!path||!/^#pjd-[a-f0-9-]{36}$/.test(location.hash))return;
 if(dedicated?!PJD.claimReader:location.ancestorOrigins[0]!==chrome.runtime.getURL('').slice(0,-1))return;
 const guard=PJD.guard;
 let mediaError;
 function ensure(){
   if(mediaError)throw mediaError;
   guard.check();
   const reason=guard.inspect(document);
   if(reason)return guard.block(reason,null,'下载阅读页');
 }
 let records;
 // Normal site reading and all hover-preview frames exit above.
 const pageSelector='img[id^="album_photo_"]';
 const broken=new WeakSet();
 let cleanup=()=>{};
 {
   const prepare=img=>{if(!guard.hold&&img.crossOrigin!=='anonymous')img.crossOrigin='anonymous'};
   const observer=new MutationObserver(batch=>{
     for(const record of batch)for(const n of record.addedNodes){
       if(n.nodeType!==1)continue;
       if(n.matches(pageSelector))prepare(n);
       else n.querySelectorAll(pageSelector).forEach(prepare);
     }
   });
   const unwatch=guard.watchMedia(window,reason=>{
     mediaError=Object.assign(Error(reason),{denied:true});observer.disconnect();
   });
   observer.observe(document,{childList:true,subtree:true});
   cleanup=()=>{unwatch?.();observer.disconnect()};
   guard.watch(h=>{if(h)cleanup()});
   document.addEventListener('error',e=>{
     if(e.target?.matches?.(pageSelector)&&/\/media\/photos\//.test(e.target.src))broken.add(e.target);
   },true);
 }

 function images(){
   const els=[...document.querySelectorAll('img[id^="album_photo"],img[data-page][data-original],canvas[id^="album_photo"]')];
   if(!els.length)els.push(...document.querySelectorAll('.scramble-page canvas,.image-container canvas,.reading-content canvas'));
   const out=new Map();
   for(const el of els){
     if(el.closest?.('.owl-item.cloned'))continue;
     const src=el.dataset.original||el.dataset.src||el.currentSrc||el.src||'';
     const index=Number(el.dataset.page??el.id.match(/_(\d+)$/)?.[1]??out.size);
     if(!Number.isSafeInteger(index))continue;
     if(out.has(index)&&el.tagName==='CANVAS')continue;
     if(!out.has(index)||out.get(index).el.tagName==='CANVAS')out.set(index,{el,parent:el.parentElement,src,index});
   }
   return [...out.values()].sort((a,b)=>a.index-b.index);
 }
 async function info(){
   await guard.ready;await ensure();
   if(document.readyState==='loading')return {wait:true};
   const list=images();
   if(!list.length)return {wait:true};
   const arr=[...document.scripts].map(s=>s.textContent.match(/\bpage_arr\s*=\s*(\[[^\];]*\])/)).find(Boolean);
   let expected;
   if(arr)try{expected=JSON.parse(arr[1]).length}catch{}
   if(expected&&list.length!==expected)return {wait:true,reason:'页面数量未匹配 '+list.length+' / '+expected};
   if(list[0].index<0||list[0].index>1||list.some((r,i)=>r.index!==list[0].index+i))fail('页码不连续，请检查阅读页');
   records=list;
   return {count:records.length};
 }
 function rendered(row){
   const {el,parent}=row;
   if(el.tagName==='CANVAS')return el;
   const next=el.nextElementSibling;
   if(next?.tagName==='CANVAS')return next;
   const cv=parent.querySelectorAll('canvas');
   if(cv.length===1&&parent.querySelectorAll('img[id^="album_photo"]').length<=1)return cv[0];
   return null;
 }
 async function page(index,format,report){
   await guard.ready;await ensure();
   let row=records?.[index];if(!row)fail('阅读页已变化，请重试');
   let {el,parent}=row,needsCanvas=false,lastState='';
   const stage=text=>{if(text!==lastState){lastState=text;report(text)}};
   function position(){
     needsCanvas=!!parent.closest('.scramble-page');
     if(el.tagName==='IMG')el.loading='eager';
     (el.isConnected&&el.getClientRects().length?el:parent).scrollIntoView({block:'center',behavior:'instant'});
   }
   if(el.isConnected)position();
   const start=Date.now(), end=start+30000;
   let prev=null;
   const sample=document.createElement('canvas');sample.width=8;sample.height=32;
   const probe=sample.getContext('2d',{willReadFrequently:true});
   let source,stable=0,stableURL='';
   while(Date.now()<end){
     await ensure();
     // A lazy reader may replace the placeholder node after the page count was read.
     if(!el.isConnected||el.parentElement!==parent){
       const current=images();
       if(current.length!==records.length||current.some((r,i)=>r.index!==records[i].index)){
         stage('等待页码稳定');await sleep(120);continue;
       }
       records=current;row=records[index];el=row.el;parent=row.parent;
       prev=null;stable=0;position();
     }
     const cv=rendered(row);
     if(!cv&&broken.has(el)&&el.complete&&!el.naturalWidth&&Date.now()-start>4000)fail('第 '+(index+1)+' 页图片源未响应跨域加载 '+new URL(el.src).hostname);
     if(cv?.isConnected&&cv.width>40&&cv.height>40&&(!el.naturalWidth||el.naturalWidth<40||
         (el.naturalWidth===cv.width&&el.naturalHeight===cv.height)||/blank[./]|loading\.|placeholder/i.test(el.src))){
       let pixels;
       try{
         probe.clearRect(0,0,8,32);probe.drawImage(cv,0,0,8,32);
         pixels=probe.getImageData(0,0,8,32).data;
       }catch{fail('第 '+(index+1)+' 页画布不可读，已停止保存')}
       let full=true;
       for(let y=0;y<32;y++){
         let paint=false;
         for(let x=0;x<8;x++)if(pixels[(y*8+x)*4+3]){paint=true;break}
         if(!paint){full=false;break}
       }
       if(full&&prev?.cv===cv&&pixels.every((v,i)=>v===prev.pixels[i])){source=cv;break}
       prev=full?{cv,pixels}:null;
     }else prev=null;
     const src=el.currentSrc||el.src||'';
     if(el.tagName==='IMG'&&!needsCanvas&&!cv&&el.isConnected&&el.complete&&el.naturalWidth>40&&el.naturalHeight>40&&el.getClientRects().length&&getComputedStyle(el).visibility==='visible'&&
       !/\/blank[./]|loading\.|placeholder/i.test(src)&&(!row.src||/blank[./]|loading\.|placeholder/i.test(row.src)||src===new URL(row.src,location.href).href||src.startsWith('data:image/')||src.startsWith('blob:'))){
       if(stableURL!==src){stable=0;stableURL=src}
       if(++stable>=2){source=el;break}
     }else stable=0;
     const waiting=cv?'等待画面完整':!el.complete?'载入图片':el.naturalWidth>40?'等待网站绘制':'等待替换占位图';
     stage(dedicated&&document.visibilityState==='hidden'&&Date.now()-start>2500?
       '等待画面，请切回专用标签页':waiting);
     await sleep(120);
   }
   if(!source&&needsCanvas)fail('第 '+(index+1)+' 页未生成可读画布，为避免保存错位图片已停止。请检查网站阅读模式。');
   if(!source)fail('第 '+(index+1)+' 页未正常显示，请检查登录、阅读方式或网络');
   stage('读取图像数据');
   let original;
   if(source.tagName==='IMG'){
     const src=source.currentSrc||source.src;
     const remote=src.startsWith('https:')&&new URL(src).origin!==location.origin;
     if(format==='smart'&&(!remote||!source.crossOrigin)){
       // Only use an already cached same-origin file, a local URL, or the CORS
       // response needed to read an otherwise inaccessible plain image.
       let res;
       try{
         if(remote){await guard.permit('page');await ensure()}
         res=await fetch(src,remote?{credentials:'omit',cache:'force-cache'}:
           /^https:/.test(src)?{mode:'same-origin',cache:'only-if-cached'}:{});
       }catch(e){if(e.denied)throw e}
       if(res&&[401,403,429].includes(res.status))return guard.block('阅读图片返回 '+res.status,res.headers.get('Retry-After'),'下载图片');
       if(res?.ok){
         const raw=await res.blob();
         if(/^image\/(jpeg|webp|png)$/.test(raw.type)){
           const decoded=await createImageBitmap(raw);
           const ok=decoded.width===source.naturalWidth&&decoded.height===source.naturalHeight;
           decoded.close();
           if(ok)original=raw;
         }
       }
       if(remote&&!original)fail('无法读取此页的跨域图片');
     }
     if(remote&&!source.crossOrigin){
       if(original)return exportData(original);
       await guard.permit('page');await ensure();
       const img=new Image();img.crossOrigin='anonymous';img.src=src;
       try{await img.decode();source=img}catch{fail('浏览器限制读取跨域原图，未保存此作品')}
     }
   }
   await ensure();
   stage('编码图片');
   const b=await PJD.encodePage(source,format,original);
   await ensure();return exportData(b);
 }
 async function exportData(b){
   return {data:await new Promise((ok,no)=>{
     const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);
     r.onerror=()=>no(Error('导出失败'));r.readAsDataURL(b);
   })};
 }
 const port=chrome.runtime.connect({name:location.hash.slice(1)});
 let connected=true;
 port.onDisconnect.addListener(()=>{connected=false;cleanup();void chrome.runtime.lastError});
 port.onMessage.addListener(m=>{
   const reply=result=>{if(connected)try{port.postMessage({seq:m.seq,...result})}catch{connected=false}};
   if(!guard.live()||!connected)return;
   const job=m.op==='info'?info().then(result=>{
     if(!result.wait&&dedicated)result.document=PJD.claimReader(m.owner);
     return result;
   }):page(m.index,m.format,stage=>reply({stage}));
   job.then(value=>mediaError?reply({error:mediaError.message,denied:true}):reply({value}),
     e=>reply({error:e.message,denied:!!e.denied}));
 });
})();
