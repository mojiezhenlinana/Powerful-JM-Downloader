/* Hover previews use the site's own reader. The cache contains only downscaled
   images in this tab, is bounded and expires without writing files. */
PJD.previewController=function(ui,enabled,coverOnly=()=>false,report=()=>{}){
 const $=id=>ui.querySelector('#'+id);
 const box=$('peek'),status=$('peekStatus'),hint=$('peekHint');
 const canvas=$('peekPage'),title=$('peekTitle'),number=$('peekCount');
 const metadata=new Map(),pages=new Map(),bound=new WeakMap(),links=new WeakMap();
 const MAX_PAGES=12,TTL=300000;
 let current=null,expiry;
 const guard=PJD.guard;
 const alive=s=>current===s&&!s.failed&&!s.controller.signal.aborted&&s.anchor.isConnected&&allowed();
 const key=(s,c=s.ci,i=s.index)=>s.item.id+'/'+(s.meta?.chapters[c]?.id||metadata.get(s.item.id)?.meta.chapters[c]?.id||c)+'/'+i;
 function discard(k){
   const value=pages.get(k);if(!value)return;
   value.cv.width=value.cv.height=1;pages.delete(k);
 }
 function prune(){
   clearTimeout(expiry);
   const time=performance.now();
   for(const [k,v] of pages)if(v.until<=time)discard(k);
   for(const [k,v] of metadata)if(v.until<=time)metadata.delete(k);
   if(pages.size||metadata.size)expiry=setTimeout(prune,15000);
 }
 function release(s){
   if(!s)return;
   clearTimeout(s.timer);clearTimeout(s.idle);s.controller.abort();s.unwatch?.();s.frame?.remove();
 }
 function cancel(){
   release(current);current=null;
   box.hidden=true;canvas.hidden=true;canvas.width=canvas.height=1;
 }
 function clear(){
   cancel();clearTimeout(expiry);metadata.clear();
   for(const k of pages.keys())discard(k);
 }
 function place(s){
   const r=s.anchor.getBoundingClientRect(),pad=10;
   const right=innerWidth-r.right-pad,left=r.left-pad;
   const width=Math.floor(Math.min(350,Math.max(left,right)-pad,(innerHeight*.70-54)/1.45));
   if(width<140){cancel();return}
   const height=Math.round(width*1.45)+54;
   box.style.width=width+'px';box.style.height=height+'px';
   box.style.left=Math.round(right>=left?r.right+pad:r.left-width-pad)+'px';
   box.style.top=Math.round(Math.max(pad,Math.min(innerHeight-pad-height,(r.top+r.bottom-height)/2)))+'px';
 }
 // Check the card is still bound to this work before the numbered request.
 function checkCard(s){
   const a=links.get(s.anchor);
   const link=a?.isConnected&&PJD.url(a.href||a.getAttribute('href'));
   if(!link||PJD.idOf(link.href)!==s.item.id)throw Error('封面链接已变化或不可用，请刷新列表');
 }
 function fail(s,e){
   if(!alive(s))return;
   release(s);s.failed=true;
   if(e.denied){
     const stage=e.source||'预览',msg=stage+' · '+(e.reason||e.message);
     const kept=s.cover&&!s.shown;
     if(kept){status.hidden=true;canvas.hidden=false;number.textContent='仅封面'}
     else{status.textContent=msg;status.hidden=false;canvas.hidden=true}
     hint.textContent=kept?msg:'已停止本次预览';
     report(msg+'。未重试。可开启“本页仅看封面”，避免再次发起正文请求。');
     return;
   }
   status.textContent=e.message||'预览暂不可用';status.hidden=false;canvas.hidden=true;
   hint.textContent='可点击封面手动查看';
 }
 function label(s,loading=false){
   const n=s.meta.chapters.length;
   number.textContent=(s.index<0?'末页':s.index+1)+' / '+(s.count||'…');
   hint.textContent=loading?(s.index<0?'正在载入末页…':'正在载入第 '+(s.index+1)+' 页…'):(n>1?'章节 '+(s.ci+1)+' / '+n+'　·　':'')+'滚轮翻页　·　Esc 关闭';
 }
 function copy(img,dst=canvas){
   const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
   const scale=Math.min(1,480/w,680/h);
   dst.width=Math.max(1,Math.round(w*scale));dst.height=Math.max(1,Math.round(h*scale));
   dst.getContext('2d').drawImage(img,0,0,dst.width,dst.height);
   if(dst===canvas){status.hidden=true;canvas.hidden=false}
   return dst;
 }
 function cached(k){
   const v=pages.get(k);
   if(!v||v.until<=performance.now())return;
   return v;
 }
 function remember(s,i,img,el,verify=true){
   const k=key(s,s.ci,i);
   if(cached(k))return;
   discard(k);
   while(pages.size>=MAX_PAGES)discard(pages.keys().next().value);
   pages.set(k,{cv:copy(img,document.createElement('canvas')),until:performance.now()+TTL});
   prune();
   // Readers can replace a temporary image or redraw an already filled canvas.
   // Verify locally, without clicking, scrolling or opening another reader.
   const entry=pages.get(k),frame=s.frame;
   function checkPaint(pass){
     if(!alive(s)||s.frame!==frame||pages.get(k)!==entry)return;
     if(!el.isConnected){
       const updated=frame.contentDocument&&rows(frame.contentDocument);
       if(!updated||updated.length!==s.count||!updated[i]){
         discard(k);return;
       }
       s.rows=updated;el=updated[i];
     }
     const fresh=candidate(el),initial=settling.get(el);
     if(!fresh&&!el.getClientRects().length&&img.tagName==='CANVAS'&&!img.getClientRects().length)return;
     if(fresh&&initial&&fresh.img===img&&samePaint(fresh.paint,initial.paint)){
       if(fresh.paint==='opaque'){
         copy(img,entry.cv);
         if(s.shown===k&&key(s)===k)copy(entry.cv);
       }
       if(!pass)setTimeout(()=>checkPaint(1),440);
       return;
     }
     discard(k);settling.delete(el);
     if(key(s)===k){
       s.shown=null;canvas.hidden=true;status.hidden=false;
       status.textContent='正在更新本页…';label(s,true);
     }
     const deadline=performance.now()+2000;
     function repair(){
       if(!alive(s)||s.frame!==frame||pages.has(k)||!el.isConnected)return;
       const ready=source(el);
       if(ready){
         if(key(s,s.ci,i)!==k)return;
         remember(s,i,ready,el,false);
         if(key(s)===k)display(s);
       }else if(performance.now()<deadline)requestAnimationFrame(repair);
       else if(key(s)===k)status.textContent='画面尚未就绪，请移开后重试';
     }
     requestAnimationFrame(repair);
   }
   if(verify)setTimeout(()=>checkPaint(0),160);

 }
 function display(s){
   if(s!==current)return;
   const k=key(s),v=cached(k);
   if(!v){label(s,true);return}
   if(s.shown!==k){
     pages.delete(k);pages.set(k,v);copy(v.cv);s.shown=k;
   }
   label(s);report('');
 }
 async function entry(s){
   const cached=metadata.get(s.item.id);
   if(cached&&cached.until>performance.now())return cached.meta;
   checkCard(s);
   hint.textContent='等待读取…';
   await guard.permit('album',()=>alive(s));
   if(!alive(s))return;
   hint.textContent='正在读取作品…';
   const timer=setTimeout(()=>{if(alive(s)){fail(s,Error('读取作品超时'));s.controller.abort()}},15000);
   try{
     checkCard(s);
     const r=await fetch('/album/'+s.item.id,{credentials:'same-origin',signal:s.controller.signal});
     const doc=await guard.response(r,'预览作品信息');if(!alive(s))return;
     if(PJD.idOf(r.url)!==s.item.id)throw Error('作品链接指向其他页面，已停止预览');
     const meta=PJD.album(doc,s.item);
     if(metadata.size>=40)metadata.delete(metadata.keys().next().value);
     metadata.set(s.item.id,{meta,until:performance.now()+TTL});prune();return meta;
   }finally{clearTimeout(timer)}
 }
 function rows(doc){
   const els=[...doc.querySelectorAll('img[id^="album_photo"],img[data-original][data-page]')];
   if(!els.length)els.push(...doc.querySelectorAll('.scramble-page canvas,canvas[id^="album_photo"]'));
   return els.filter(el=>!el.closest('.owl-item.cloned')).sort((a,b)=>Number(a.dataset.page)-Number(b.dataset.page));
 }
 // Respond on the next paint instead of waiting on multiple 100–120 ms timers.
 const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
 function mount(s,id){
   if(s.frame&&s.book===id)return s.frame;
   s.unwatch?.();s.frame?.remove();s.book=id;s.rows=null;s.lastStep='';
   const f=document.createElement('iframe');
   f.title='PJD 临时预览';f.tabIndex=-1;f.setAttribute('aria-hidden','true');
   f.setAttribute('sandbox','allow-scripts allow-same-origin');
   f.setAttribute('allow',"autoplay 'none'; camera 'none'; microphone 'none'");
   f.addEventListener('load',()=>{
     if(!alive(s)||f!==s.frame)return;
     const reason=f.contentDocument?guard.inspect(f.contentDocument):'无法确认阅读页访问状态';
     if(reason)guard.block(reason,null,'预览阅读页').catch(e=>{if(f===s.frame)fail(s,e)});
   });
   f.src='/photo/'+id+'?read_mode=read-by-page';f.className='readerFrame';s.frame=f;ui.append(f);
   return f;
 }
 async function reader(s,valid){
   const id=s.meta.chapters[s.ci].id;
   if(!s.frame||s.book!==id){
     await guard.permit('reader',valid);
     if(!valid())return;
   }
   const f=mount(s,id);
   if(s.rows)return s.rows;
   const deadline=performance.now()+18000;
   while(valid()&&s.frame===f&&performance.now()<deadline){
     const doc=f.contentDocument;
     if(doc&&doc.URL!=='about:blank'){
       if(s.observed!==doc){
         s.unwatch?.();s.observed=doc;s.unwatch=guard.watchMedia(doc.defaultView,reason=>{if(s.frame===f&&s.observed===doc)fail(s,Object.assign(Error(reason),{denied:true,reason,source:'预览图片'}))});
       }
       const reason=guard.inspect(doc);
       if(reason)return guard.block(reason,null,'预览阅读页');
       if(doc.readyState!=='loading'){
         const data=rows(doc);
         if(data.length)return s.rows=data;
       }
     }
     await nextFrame();
   }
   if(valid()&&s.frame===f)return guard.block('阅读页超时或无法识别',null,'预览阅读页');
 }
 // Never put a loading image or a partial reader paint into the page cache.
 const settling=new WeakMap(),opaque=new WeakSet();
 let probe;
 function sample(cv){
   if(opaque.has(cv))return 'opaque';
   if(!probe){
     const tiny=document.createElement('canvas');
     tiny.width=8;tiny.height=32;
     probe=tiny.getContext('2d',{willReadFrequently:true});
   }
   try{
     probe.clearRect(0,0,8,32);
     probe.drawImage(cv,0,0,8,32);
     const rgba=probe.getImageData(0,0,8,32).data;
     // Every horizontal band needs paint. A single filled pixel is insufficient.
     for(let y=0;y<32;y++){
       let filled=false;
       for(let x=0;x<8;x++)if(rgba[y*32+x*4+3]){filled=true;break}
       if(!filled)return null;
     }
     return rgba;
   }catch(e){
     if(e.name!=='SecurityError')throw e;
     // An unreadable canvas may only be copied as displayed. Discard the tainted probe.
     opaque.add(cv);probe=null;
     return 'opaque';
   }
 }
 function samePaint(a,b){
   return a===b||(typeof a!=='string'&&typeof b!=='string'&&a.length===b.length&&a.every((v,i)=>v===b[i]));
 }
 function candidate(el){
   const p=el?.parentElement;
   if(!p||!el.isConnected||el.closest('.owl-item.cloned'))return;
   const doc=el.ownerDocument;
   const cv=el.tagName==='CANVAS'?el:el.nextElementSibling?.tagName==='CANVAS'?el.nextElementSibling:
     p.querySelectorAll('canvas').length===1&&p.querySelectorAll('img[id^="album_photo"],img[data-page]').length===1?p.querySelector('canvas'):null;
   if(cv){
     if(!cv.isConnected||cv.width<=40||cv.height<=40||!cv.getClientRects().length||getComputedStyle(cv).visibility!=='visible')return;
     if(el.tagName==='IMG'&&!/blank[./]|loading\.|placeholder/i.test(el.currentSrc||el.src)&&el.naturalWidth>40&&el.naturalHeight>40&&
        (el.naturalWidth!==cv.width||el.naturalHeight!==cv.height))return;
     const paint=sample(cv);
     if(!paint)return;
     return {img:cv,paint,delay:paint==='opaque'?96:32};
   }
   // Never substitute a reader's intermediate IMG for a missing or hidden canvas.
   if(el.tagName!=='IMG'||el.closest('.scramble-page')||p.querySelector('canvas')||
      doc.querySelector('.scramble-page,canvas[id^="album_photo"],img[id^="album_photo"] + canvas'))return;
   const src=el.currentSrc||el.src;
   if(doc.readyState!=='complete'||!el.complete||!src||el.naturalWidth<=40||el.naturalHeight<=40||
      !el.getClientRects().length||getComputedStyle(el).visibility!=='visible'||/blank[./]|loading\.|placeholder/i.test(src))return;
   return {img:el,paint:src,delay:96};
 }
 function source(el){
   const next=candidate(el);
   if(!next){settling.delete(el);return}
   const {img,paint,delay}=next,stamp=(img.naturalWidth||img.width)+'x'+(img.naturalHeight||img.height);
   const prev=settling.get(el),now=performance.now();
   if(!prev||prev.img!==img||prev.stamp!==stamp||!samePaint(prev.paint,paint)){
     settling.set(el,{img,stamp,paint,since:now});
     return;
   }
   if(now-prev.since>=delay)return img;
 }


 function session(anchor){
   return {anchor,item:bound.get(anchor),controller:new AbortController(),ci:0,index:0,count:0,seq:0,pending:0,last:-1000};
 }
 function steer(s,dir){
   const next=s.index+dir;
   if(next>=0&&next<s.count){s.index=next;return true}
   const c=s.ci+dir,chapter=s.meta.chapters[c];
   if(!chapter)return false;
   s.ci=c;s.count=chapter.count||0;s.index=dir<0?s.count-1:0;
   return true;
 }
 function advance(s){
   while(s.count&&s.pending){
     const dir=Math.sign(s.pending);s.pending-=dir;
     if(!steer(s,dir)){s.pending=0;break}
   }
 }
 function targets(s){
   const d=s.dir||1;
   return [0,d,2*d,3*d,-d].map(n=>s.index+n).filter(i=>i>=0&&i<s.count);
 }
 function center(s,el){
   const win=s.frame.contentWindow;
   const r=(el.getClientRects().length?el:el.parentElement).getBoundingClientRect();
   win.scrollTo({top:Math.max(0,win.scrollY+r.top+(r.height-win.innerHeight)/2),behavior:'instant'});
 }
 // Use the same previous/next controls as the site's page-by-page reader.
 // It draws the current spread and up to three following pages itself.
 function isReaderControl(b){
   if(!b?.isConnected||b.hasAttribute('onclick'))return false;
   const href=(b.getAttribute('href')||'').trim();
   return !href||href==='#'||/^javascript:\s*void\s*(?:\(\s*0\s*\)|0)\s*;?$/i.test(href);
 }
 function turnPage(b,doc){
   // This control belongs to the disposable preview frame only. A placeholder
   // URL never needs to be active, even if a listener initiates a second click.
   if(!isReaderControl(b)||b.ownerDocument!==doc||!guard.live())return;
   if(b.hasAttribute('href'))b.removeAttribute('href');
   if(b.hasAttribute('href')||!b.isConnected||b.ownerDocument!==doc)return;
   const event=new MouseEvent('click',{bubbles:true,cancelable:true,view:doc.defaultView});
   event.preventDefault();
   if(event.defaultPrevented)b.dispatchEvent(event);
 }
 async function position(s,data,valid){
   const doc=s.frame.contentDocument;
   if(!doc)return;
   const slide=doc.querySelector('.owl-item.active:not(.cloned)');
   const at=slide?data.findIndex(el=>slide.contains(el)):-1;
   if(slide&&(at<0||at===s.index))return;
   const stamp=at+'/'+s.index;
   if(stamp===s.lastStep)return;
   const b=slide&&doc.querySelector(at<s.index?'a.read-next':'a.read-prev');
   if(slide&&!isReaderControl(b))return;
   if(!slide&&doc.readyState!=='complete')return;
   await guard.permit('page',valid);
   if(!valid()||doc!==s.frame.contentDocument||cached(key(s))||candidate(data[s.index]))return;
   if(slide!==doc.querySelector('.owl-item.active:not(.cloned)'))return;
   s.lastStep=stamp;
   if(slide)turnPage(b,doc);
   else if(data[s.index]?.isConnected)center(s,data[s.index]);
 }
 function detail(el){
   const cv=el.parentElement?.querySelector('canvas');
   if(cv)return '画布 '+cv.width+'×'+cv.height;
   if(!el.complete)return '图片仍在下载';
   if(!el.naturalWidth)return '等待图片响应';
   if(el.naturalWidth<40)return el.ownerDocument.readyState==='complete'?'等待站点替换占位图':'等待阅读页就绪';
   return '原图 '+el.naturalWidth+'×'+el.naturalHeight+'，等待网站绘制';
 }
 function refresh(s){
   clearTimeout(s.idle);
   s.idle=setTimeout(()=>{
     if(!alive(s)||!s.frame||!cached(key(s)))return;
     ++s.seq;s.unwatch?.();s.frame.remove();s.frame=s.rows=s.observed=null;
   },30000);
   const rev=++s.seq;
   const valid=()=>alive(s)&&rev===s.seq;
   gather(s,valid).catch(e=>{if(valid())fail(s,e)});
 }
 async function gather(s,valid){
   advance(s);
   const hit=s.count&&cached(key(s));
   if(s.count){
     display(s);
     // On a hit continue harvesting only pixels already drawn in this frame.
     if(hit&&(!s.frame||s.book!==s.meta.chapters[s.ci].id||!s.rows))return;
   }else label(s,true);
   if(hit){
     await nextFrame();
     if(!valid()||!s.frame||!s.rows)return;
   }
   let data=hit?s.rows:await reader(s,valid);
   if(!valid()||!data)return;
   const chapter=s.meta.chapters[s.ci];
   s.count=chapter.count=data.length;
   s.index=s.index<0?s.count-1:Math.min(s.index,s.count-1);
   if(s.pending){
     advance(s);
     if(chapter!==s.meta.chapters[s.ci]){refresh(s);return}
   }
   display(s);
   const list=targets(s);
   // Copy already rendered neighbors only. Never force a neighbor to load.
   const start=performance.now();
   let reported=0,lastCheck=-Infinity,positioning=false,permitTime=0,permitStart=0;
   while(valid()){
     if(performance.now()-lastCheck>250){
       const reason=guard.inspect(s.frame.contentDocument);
       if(reason)return guard.block(reason,null,'预览阅读页');
       lastCheck=performance.now();
     }
     if(!data[s.index]?.isConnected||data[s.index].ownerDocument!==s.frame.contentDocument){
       if(!s.frame.contentDocument)return guard.block('无法确认阅读页访问状态',null,'预览阅读页');
       const fresh=rows(s.frame.contentDocument);
       if(fresh.length===s.count)data=s.rows=fresh;
       else{
         if(performance.now()-start>20000)throw Error('阅读页已变化，已停止预览');
         await nextFrame();continue;
       }
     }
     const missing=[];
     for(const i of list){
       const k=key(s,s.ci,i),saved=cached(k);
       if(saved)continue;
       const img=source(data[i]);
       if(!img){missing.push(i);continue}
       remember(s,i,img,data[i]);
       if(i===s.index)display(s);
     }
     if(!missing.length)return;
     const t=performance.now(),ready=!!cached(key(s));
     if(!ready&&current===s&&t-start>1800&&t-start-reported>1000){
       reported=t-start;hint.textContent='第 '+(s.index+1)+' 页 · '+detail(data[s.index]);
     }
     if(ready?t-start>1500:!positioning&&t-start-permitTime>20000){
       if(!ready)throw Error('本页没有完成渲染 · '+detail(data[s.index]));
       return;
     }
     if(!hit&&!ready&&!positioning&&!settling.has(data[s.index])){
       positioning=true;permitStart=t;
       // Continue watching for the site's next paint while a page action waits its turn.
       position(s,data,()=>valid()&&!cached(key(s))).catch(e=>{
         if(valid()&&e.name!=='AbortError')fail(s,e);
       }).finally(()=>{permitTime+=performance.now()-permitStart;positioning=false});
     }
     if(ready&&t-start>180)await new Promise(resolve=>setTimeout(resolve,60));
     else await nextFrame();
   }
 }
 async function start(s){
   const saved=metadata.get(s.item.id);
   if(saved&&saved.until>performance.now())s.meta=saved.meta;
   else{
     s.meta=await entry(s);
     if(!alive(s))return;
   }
   s.count=s.meta.chapters[0].count||0;

   if(s===current)title.textContent=s.meta.title||title.textContent;
   refresh(s);
 }
 function wheel(e,anchor){
   const s=current;
   if(!e.isTrusted||!s||s.anchor!==anchor||s.failed||e.shiftKey||e.ctrlKey||e.metaKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
   e.preventDefault();e.stopPropagation();
   const dir=Math.sign(e.deltaY),now=performance.now();
   if(dir===s.dir&&e.deltaMode===0&&Math.abs(e.deltaY)<65&&now-s.last<Math.min(45,guard.waits.page))return;
   s.last=now;s.dir=dir;
   if(!s.count){
     s.pending=Math.max(s.ci===0?0:-8,Math.min(8,s.pending+dir));
     return;
   }
   if(steer(s,dir))refresh(s);
 }
 function enter(anchor){
   cancel();
   const s=session(anchor);
   const dwell=guard.waits.hover;
   current=s;box.hidden=false;place(s);if(!alive(s))return;
   title.textContent=s.meta?.title||s.item.title||'JM'+s.item.id;number.textContent='…';
   const img=anchor.querySelector('img');
   if(img?.complete&&img.naturalWidth>32&&img.naturalHeight>32&&!/blank[./]|loading\.|placeholder/i.test(img.currentSrc||img.src)){
     copy(img);s.cover=true;number.textContent='封面';hint.textContent='正在载入首页…';
   }else{status.hidden=false;status.textContent='载入中…';hint.textContent='滚轮翻页　·　Esc 关闭'}
   if(coverOnly()){
     s.failed=true;
     if(!s.cover)status.textContent='页面暂未显示封面';
     hint.textContent='仅显示已有封面 · 未请求正文';return;
   }
   const run=()=>{if(alive(s))start(s).catch(e=>fail(s,e))};
   if(!dwell||(cached(key(s))&&metadata.get(s.item.id)?.until>performance.now()))run();
   else s.timer=setTimeout(run,dwell);
 }
 function allowed(){return guard.live()&&!guard.hold&&enabled()&&!document.hidden&&innerWidth>=600}
 guard.watch(h=>{if(h)clear()});
 function attach(anchor,item,link=anchor){
   links.set(anchor,link);
   if(bound.has(anchor)){
     if(bound.get(anchor).id!==item.id&&current?.anchor===anchor)cancel();
     bound.set(anchor,item);return;
   }
   bound.set(anchor,item);
   anchor.addEventListener('pointerenter',e=>{
     if(e.isTrusted&&allowed()&&e.pointerType!=='touch'&&!e.buttons){enter(anchor)}
   });
   anchor.addEventListener('pointerleave',()=>{if(current?.anchor===anchor)cancel()});
   anchor.addEventListener('pointerdown',cancel);
   anchor.addEventListener('wheel',e=>wheel(e,anchor),{passive:false,capture:true});
 }
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){cancel()}},true);
 window.addEventListener('pagehide',clear);
 function moved(){cancel()}
 window.addEventListener('resize',moved);
 window.addEventListener('scroll',moved,{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancel()}});
 return {cancel,clear,attach};
};

