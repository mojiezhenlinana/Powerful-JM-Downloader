
(async()=>{
 const home=/^\/(?:index\.php|home\/?)?$/i.test(location.pathname);
 const previewKey=home?'homePreview':'hoverEnabled';
 const favorite=/^\/user\/[^/]+\/favorite\/albums\/?$/.test(location.pathname);
 if(window!==window.top)return;
 const {cards,put,url,idOf}=PJD;
 const guard=PJD.guard;
 await guard.ready;
 const issue=guard.inspect(document);
 if(issue){if(!guard.hold)await guard.block(issue,null,'作品列表').catch(()=>{});return}
 if(!guard.live())return;
 const version=chrome.runtime.getManifest().version;
 const state=await PJD.storage('get',null);
 if(home&&state.homePreview==null){
   state.homePreview=state.hoverEnabled!==false;
   await put('homePreview',state.homePreview);
 }
 function previewOn(){return state[previewKey]!==false}
 const shell=document.createElement('div');document.body.append(shell);
 const ui=shell.attachShadow({mode:'open'});
 ui.innerHTML='<style>'+
 ':host{all:initial;position:fixed;right:14px;top:14px;z-index:2147483645;font:14px/1.55 "Microsoft YaHei",system-ui,sans-serif;color:#fafafa}'+
 '*{box-sizing:border-box}[hidden]{display:none!important}button{cursor:pointer;color:inherit;background:#36363c;border:0;padding:9px 12px;border-radius:9px;font:inherit}button:hover{background:#505059}button:disabled{opacity:.6}'+
 '.accent{background:#ff982f;color:#211406;font-weight:700}.accent:hover{background:#ffae58}#dock{display:flex;align-items:center;gap:3px;float:right;padding:3px;background:#202023;border:1px solid #ffffff26;border-radius:12px;box-shadow:0 3px 18px #0004}'+
 '#dock button{padding:6px 10px}#dock #quickPreview{display:flex;align-items:center;gap:6px;font-size:13px;background:#34343a;color:#ccc}#quickPreview::before{content:"";height:7px;width:7px;border-radius:50%;background:#939399}#dock #quickPreview[aria-pressed="true"]{color:#ffb66a;background:#412e1f}#quickPreview[aria-pressed="true"]::before{background:#ff982f}#dock #quickPreview:hover{filter:brightness(1.2)}#toggle{display:flex;align-items:center;gap:7px}svg{height:17px;width:17px;vertical-align:middle}#hide,#restore{background:transparent}#hide:hover,#restore:hover{background:#414148}#dock.off{opacity:.72}#dock.off:hover{opacity:1}'+
 'aside{clear:both;position:relative;top:8px;width:min(318px,88vw);max-height:calc(100vh - 80px);overflow:auto;padding:19px;background:#1d1d21;border:1px solid #ffffff20;border-radius:15px;box-shadow:0 12px 60px #0006}'+
 'strong{font-size:17px}small{color:#ff9c40;letter-spacing:1px}#close{float:right;padding:2px 9px}p{color:#c5c5cb;margin:9px 0;font-size:12px}'+
 'section{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:12px 0}#go,#load,#resumeProtection{width:100%}#resumeProtection{background:#543920;color:#ffca8b}#protection{overflow-wrap:anywhere}#stat{font-size:20px;font-weight:bold;margin-top:12px}label{display:flex;gap:7px;align-items:center;margin:12px 0}input{accent-color:#ff982f;width:16px;height:16px}'+
 '#peek{position:fixed;pointer-events:none;background:#19191dfc;color:white;display:flex;flex-direction:column;gap:6px;border-radius:11px;border:1px solid #ffffff40;box-shadow:0 12px 36px #0007;overflow:hidden;padding:6px}'+
 '#peek header,#peek footer{display:flex;align-items:center;gap:12px;padding:0 4px}#peekTitle{flex:1;min-width:0;font-size:12px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}#peekCount{flex-shrink:0;font-size:12px;color:#ffb767;font-weight:600;font-variant-numeric:tabular-nums}#peek div{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr);flex:1;min-height:0;display:grid;place-items:center;background:#111114;border-radius:6px;overflow:hidden}#peek canvas{display:block;object-fit:contain;width:100%;height:100%;min-width:0;min-height:0}#previewIssue{color:#ffbf79;background:#39291d;border-radius:8px;padding:9px}#peekHint{font-size:11px;color:#c7c7ce;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#peekStatus{text-align:center;color:#ccc;padding:14px}'+
 '.readerFrame{position:fixed;top:0;left:0;width:1024px;height:960px;clip-path:inset(0 99.9% 99.9% 0);opacity:.001;border:none;pointer-events:none}'+
 '#autoPause{display:flex;align-items:center;gap:9px;width:100%;padding:9px 12px;border-radius:9px;border:1px solid #47474e;background:#2a2a30;color:#dedee6;font-size:13px;cursor:pointer}#autoPause:before{content:"";width:28px;height:16px;border-radius:12px;background:radial-gradient(circle at 8px 8px,#fff 5px,transparent 6px),#666671}#autoPause[aria-checked="true"]{border-color:#774e29;color:#ffbf7b;background:#39291d}#autoPause[aria-checked="true"]:before{background:radial-gradient(circle at 20px 8px,#24180f 5px,transparent 6px),#ff9c40}#autoPause:disabled{opacity:.6;cursor:default}#autoPauseHint{font-size:12px;line-height:1.5;color:#bdbdc8;margin:7px 0 0}.pjdWaits{clear:both;background:#17171b;border:1px solid #3a3a43;border-radius:10px;margin:12px 0;padding:10px 12px;color:#fafafa;font-size:13px}.pjdWaits summary{cursor:pointer;font-weight:600}.pjdWaits summary span{float:right;color:#aaaab7;font-weight:400}.pjdWaits p{font-size:12px;line-height:1.5;color:#bdbdc8;margin:8px 0 0}.pjdWaits label{display:flex;justify-content:space-between;align-items:center;margin:7px 0;color:#dedee6;font-weight:400;font-size:13px}.pjdWaits input[type=number]{font:inherit;font-variant-numeric:tabular-nums;width:108px;height:30px;background:#242429;border:1px solid #46464e;color:#fff;border-radius:6px;padding:4px 6px;text-align:right}.pjdWaits input:focus{outline:1px solid #ff982f}.pjdWaits input:invalid{border-color:#fa8166}.waitActions{display:grid;grid-template-columns:1.2fr 1.15fr 1fr;gap:5px;margin-top:12px}.pjdWaits button{font-size:12px;padding:8px 2px;color:#eeeef4;background:#37373e;border-radius:7px}.pjdWaits button:hover{filter:brightness(1.16)}.pjdWaits #delaySave{background:#ff982f;color:#251807;font-weight:600}#delayNote[data-warn=true]{color:#ffbd78}.pjdNotice{margin:12px 0 4px;color:#ffbc77;font-size:13px}.pjdNotice summary{cursor:pointer}.pjdNotice p{font-size:12px;line-height:1.65;color:#c9c9d2;margin-top:8px}</style><div id="dock"><button class="accent" id="toggle" title="打开 PJD" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v17M4 12l8 8 8-8"/></svg><b id="picked">PJD</b></button>'+
 '<button id="quickPreview" aria-pressed="true" title="关闭悬停预览">预览 · 开</button><button id="hide" title="隐藏 PJD" aria-label="隐藏 PJD"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3l18 18M2 12q3-5 5-5m4-2q7-1 11 7l-3 4M2 12q6 9 14 6M10 10a3 3 0 0 0 4 4"/></svg></button>'+
 '<button id="restore" title="显示 PJD" hidden>显示 PJD</button></div>'+
 '<aside hidden><button id="close" aria-label="收起">×</button><small id="pjdVersion"></small><br><strong>下载与预览</strong><div id="batch"><div id="stat"></div><p id="status"></p><button id="load">读取全部收藏</button><section><button id="all">本页全选</button><button id="invert">本页反选</button><button id="select">全选已读取</button><button id="clear">取消全部</button></section></div><button class="accent" id="go">选择目录并下载 →</button><label><input id="hoverEnabled" type="checkbox">悬停预览</label><label><input id="coverOnly" type="checkbox">本页仅看封面（不请求正文）</label><p id="previewIssue" role="status" hidden></p><details class="pjdWaits"><summary>等待时间 <span>毫秒</span></summary><p>悬停后开始预览。其余四项为同类请求之间的最短间隔，跨标签页生效。</p><label>悬停预览<input id="delay-hover" type="number" min="0" max="2147483647" step="1" inputmode="numeric" required></label><label>作品信息<input id="delay-album" type="number" min="0" max="2147483647" step="1" inputmode="numeric" required></label><label>收藏分页请求<input id="delay-scan" type="number" min="0" max="2147483647" step="1" inputmode="numeric" required></label><label>阅读页请求<input id="delay-reader" type="number" min="0" max="2147483647" step="1" inputmode="numeric" required></label><label>主动翻页<input id="delay-page" type="number" min="0" max="2147483647" step="1" inputmode="numeric" required></label><div class="waitActions"><button type="button" id="delayReset">恢复默认</button><button type="button" id="delayZero">全设为 0</button><button type="button" id="delaySave">保存</button></div><p role="status" id="delayNote"></p></details><button id="autoPause" type="button" role="switch" aria-checked="true" aria-label="自动保护暂停" aria-describedby="autoPauseHint" disabled>自动保护暂停 · 开</button><p id="autoPauseHint"></p><p id="protection">滚轮翻页，移开或按 Esc 退出。预览可能产生站点阅读记录。</p><button id="resumeProtection" hidden>已确认网站正常，解除暂停</button><details class="pjdNotice"><summary>免责声明与使用须知</summary><p>本扩展为非官方工具，与站点无隶属关系。请仅保存已获授权的内容，遵守站点规则，勿传播未获许可的作品。</p><p>悬停预览和下载会使用登录会话，可能产生流量、阅读记录或访问限制。建议启用自动保护暂停和低频模式。遇到 403、429 或验证提示时停止操作，确认网站恢复后再继续。</p><p>任务和下载记录保存在本机，同一浏览器配置内共享。请妥善保管文件和目录授权。网站变化、登录失效或浏览器退出可能中断任务。智能压缩可能损失少量细节，需保留像素时请使用无损模式。</p></details></aside>'+
 '<section id="peek" hidden><header><b id="peekTitle"></b><span id="peekCount"></span></header><div><span id="peekStatus" role="status"></span><canvas id="peekPage" hidden></canvas></div><footer id="peekHint"></footer></section>';
 const q=s=>ui.querySelector(s),tell=s=>q('#status').textContent=s;
 // Old tabs may outlive their extension context. Finish UI actions locally
 // and show a refresh hint instead of leaking rejected promises to Chrome.
 const action=fn=>async event=>{
   if(!guard.live())return;
   try{return await fn(event)}
   catch(e){
     if(!guard.live(e))return;
     q('#protection').textContent=e.message||'操作未完成，请刷新当前页';
   }
 };
 q('#pjdVersion').textContent='PJD '+version+(home?'　/　首页':'　/　作品列表');
 window.addEventListener('focus',()=>guard.live());
 function open(show){q('aside').hidden=!show;q('#toggle').setAttribute('aria-expanded',String(show))}
 q('#toggle').onclick=()=>open(q('aside').hidden);
 q('#close').onclick=()=>open(false);
 q('#hide').onclick=action(()=>put('siteEnabled',false));
 q('#restore').onclick=action(()=>put('siteEnabled',true));
 q('#quickPreview').onclick=()=>guard.hold?open(true):flipPreview();
 const flipPreview=action(()=>put(previewKey,!previewOn()));
 q('#hoverEnabled').onchange=action(e=>put(previewKey,e.target.checked));
 q('#batch').hidden=!favorite;
 if(!favorite)q('#go').textContent='打开下载管理器 →';
 const issueNote=q('#previewIssue');
 const coverOnly=q('#coverOnly');
 function reportPreview(text){
   issueNote.hidden=!text;issueNote.textContent=text||'';
 }
 const peek=PJD.previewController(ui,()=>state.siteEnabled!==false&&previewOn(),()=>coverOnly.checked,reportPreview);
 coverOnly.onchange=()=>{peek.cancel?.();reportPreview(coverOnly.checked?'仅使用已有封面，不会请求作品信息或阅读页。':'')};
 const canonical=new URL(location.href);canonical.searchParams.delete('page');canonical.hash='';
 if(favorite)await put('lastUrl',canonical.href);
 let loaded=new Map();

 let page=[],busy=false,scanAbort;
 const boxes=new WeakMap();
 const key=id=>'pick:'+id;
 PJD.bindWaits(id=>q('#'+id));
 guard.bindAutoPause(q('#autoPause'),q('#autoPauseHint'));
 const protection=q('#protection').textContent;
 let countdown;
 const resumeButton=q('#resumeProtection');
 const normalGo=q('#go').textContent;
 function showHold(){
   clearTimeout(countdown);
   const h=guard.hold;
   const left=Math.max(0,Math.ceil(((h?.until||0)-Date.now())/1000));
   const canConfirm=h&&!h.stale&&!h.local;
   resumeButton.hidden=!canConfirm||!favorite||!!h?.timed;
   resumeButton.disabled=!canConfirm||left>0;
   q('#go').textContent=canConfirm?'打开下载管理器 →':normalGo;
   q('#go').disabled=!!h?.stale;
   const info=q('#protection');
   if(!h){info.textContent=protection;return}
   if(!canConfirm){info.textContent=h.reason;return}
   const remaining=Math.floor(left/60)+' 分 '+left%60+' 秒';
   info.textContent=h.timed?guard.describe(h)+'。网站要求等待 '+remaining+'。到期后可手动重试。':
     guard.describe(h)+'。已暂停。'+(left?'还需等待 '+remaining+'，之后请手动确认。':
     favorite?'请确认网站恢复后手动解除。':'请在下载管理器确认恢复。');
   if(left)countdown=setTimeout(showHold,1000);
 }
 resumeButton.onclick=action(async event=>{
   const h=guard.hold;
   if(!favorite||!event?.isTrusted||!h||h.stale||h.local||Date.now()<h.until)return;
   await guard.resume(event);
   if(!guard.hold)tell('已解除暂停。下载和收藏读取需手动继续。');
 });
 guard.watch(h=>{
   q('#load').disabled=!!h;
   if(h)scanAbort?.abort();
   if(h?.stale)q('#pjdVersion').textContent='PJD '+version+' · 请刷新网页';
   showHold();paint();
 });
 window.addEventListener('pagehide',()=>{clearTimeout(countdown);scanAbort?.abort()});
 window.addEventListener('pageshow',()=>{if(guard.live())showHold()});
 const choose=async(items,mode)=>{
   const set={},unset=[];
   for(const item of items){
     const k=key(item.id);
     if(mode==='invert'?state[k]:!mode)unset.push(k);
     else set[k]=item;
   }
   if(unset.length)await PJD.storage('remove',unset);
   if(Object.keys(set).length)await PJD.storage('set',set);
 };
 function paint(){
   const count=Object.keys(state).filter(k=>k.startsWith('pick:')).length;
   q('#stat').textContent='已选 '+count+' 部';
   const visible=state.siteEnabled!==false;
   q('#picked').textContent=favorite?'PJD · '+count:'PJD';
   q('#dock').classList.toggle('off',!visible);
   q('#restore').hidden=visible;q('#toggle').hidden=q('#hide').hidden=!visible;
   const on=previewOn(),b=q('#quickPreview');
   b.disabled=false;b.hidden=!visible;b.setAttribute('aria-pressed',String(on&&!guard.hold));
   b.title=guard.hold?'查看暂停原因和恢复方式':on?'关闭悬停预览':'开启悬停预览';
   b.textContent=guard.hold?.stale?'请刷新网页':guard.hold?'已暂停 · 查看':(home?'首页预览':'预览')+(on?' · 开':' · 关');
   coverOnly.disabled=!on||!!guard.hold;
   q('#hoverEnabled').checked=on;q('#hoverEnabled').disabled=!!guard.hold;
   if(!visible)open(false);
   if(!visible||!q('#hoverEnabled').checked)peek.clear();
   for(const {n,item} of page){
     const b=boxes.get(n);if(!b)continue;
     const yes=!!state[key(item.id)],done=!!state['done:'+item.id];
     b.el.hidden=!visible;b.el.style.display=visible?'':'none';
     b.input.checked=yes;b.badge.hidden=!done;
     n.style.outline=visible&&yes?'3px solid #ff942e':b.outline;
   }
 }
 function scan(){
   if(!favorite){
     for(const a of document.querySelectorAll('a[href*="/album/"]')){
       const id=idOf(a.getAttribute('href'));
       if(!id||a.closest('nav,header,footer,#Comic_Top_Nav'))continue;
       const card=a.closest('.thumb-overlay,.thumb-overlay-albums,.thumb-overlay-album,.album-item,.video-item,.owl-item,.list-col,.well,[class*="col-"]');
       if(!home&&!card)continue;
       let target=a;
       if(!a.querySelector('img,picture')&&!a.matches('[style*="background-image"]')){
         if(!home||!card||!card.querySelector('img,picture'))continue;
         const ids=new Set([...card.querySelectorAll('a[href*="/album/"]')].map(link=>idOf(link.getAttribute('href'))).filter(Boolean));
         if(ids.size!==1||card.querySelector('a[href*="/album/"] img'))continue;
         target=card;
       }
       peek.attach(target,{id,title:a.title||target.querySelector('img')?.alt||'JM'+id},a);
     }
     paint();return;
   }
   page=cards(document);
   for(const {n,item,link} of page){
     loaded.set(item.id,item);
     const anchor=n.querySelector('.thumb-overlay,.thumb-overlay-albums')||n.querySelector('a[href*="/album/"]')||n;
     peek.attach(anchor,item,link);
     if(boxes.has(n))continue;
     if(getComputedStyle(n).position==='static')n.style.position='relative';
     const el=document.createElement('div');
     el.style.cssText='position:absolute;top:7px;left:7px;z-index:50';
     const s=el.attachShadow({mode:'open'});
     s.innerHTML='<style>label{background:#18181ddd;display:flex;align-items:center;border-radius:7px;padding:5px;cursor:pointer;font:12px sans-serif;color:#8affb1}input{accent-color:#ff942e;width:20px;height:20px;margin:0;cursor:pointer}</style><label><input type="checkbox"><span hidden>　已下载</span></label>';
     const input=s.querySelector('input');input.setAttribute('aria-label','选择 JM'+item.id);
     input.onchange=action(()=>choose([item],input.checked));
     el.onclick=e=>e.stopPropagation();
     boxes.set(n,{el,input,badge:s.querySelector('span'),outline:n.style.outline});
     n.prepend(el);
   }
   paint();
 }
 scan();
 tell(page.length?'本页 '+page.length+' 部，已读取 '+loaded.size+' 部':'没有识别到作品，请检查收藏夹、登录或页面结构');
 chrome.storage.onChanged.addListener((diff,area)=>{
   if(!guard.live()||area!=='local')return;
   for(const [k,v] of Object.entries(diff))if(v.newValue===undefined)delete state[k];else state[k]=v.newValue;
   paint();
 });
 let timer;
 new MutationObserver(records=>{
   if(!favorite&&records.some(r=>r.type==='attributes'||[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('a[href*="/album/"],img,picture')||n.querySelector('a[href*="/album/"],img,picture'))))){
     clearTimeout(timer);timer=setTimeout(scan,175);return;
   }
   if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches('[id*="favorite"][id*="album"]')||n.querySelector('[id*="favorite"][id*="album"]'))))){
     clearTimeout(timer);timer=setTimeout(scan,150);
   }
 }).observe(document.body,home?{childList:true,subtree:true,attributes:true,attributeFilter:['href']}:{childList:true,subtree:true});
 q('#all').onclick=action(()=>choose(page.map(r=>r.item),true));
 q('#invert').onclick=action(()=>choose(page.map(r=>r.item),'invert'));
 q('#select').onclick=action(()=>choose([...loaded.values()],true));
 q('#clear').onclick=action(()=>PJD.storage('remove',Object.keys(state).filter(k=>k.startsWith('pick:'))));
 q('#go').onclick=action(async()=>{
   if(!await guard.send({op:'show'}))throw Error('无法打开管理器，请刷新网页后重试');
 });
 q('#load').onclick=async()=>{
   if(busy){scanAbort.abort();return}
   if(!guard.live()||guard.hold)return;
   scanAbort=new AbortController();
   const active=()=>guard.live()&&!scanAbort.signal.aborted;
   busy=true;q('#load').textContent='停止读取';
   try{
     const current=Number(new URL(location.href).searchParams.get('page')||1);
     const seen=new Set([current]);
     let last=Math.max(1,current),total=0;
     function inspect(doc){
       let found=cards(doc);
       if(!found.length)throw Error('未找到收藏，检查登录或页面结构');
       for(const {item} of found)loaded.set(item.id,item);
       for(const a of doc.querySelectorAll('a[href*="page="]')){
         const u=url(a.getAttribute('href'));if(!u||u.pathname.replace(/\/$/,'')!==location.pathname.replace(/\/$/,''))continue;
         const p=Number(u.searchParams.get('page'));if(Number.isSafeInteger(p)&&p>0)last=Math.max(last,p);
       }
       const text=doc.body?.innerText||doc.textContent||'';
       const match=text.match(/(?:總數|总数)\s*[:：]\s*([\d,]+)/);
       if(match)total=Number(match[1].replace(/,/g,''));
     }
     loaded.clear();inspect(document);
     for(let i=1;busy&&i<=last;i++){
       if(i>1000)throw Error('分页数量异常，已停止');
       if(seen.has(i))continue;
       const target=new URL(canonical);target.searchParams.set('page',i);
       tell('正在读取第 '+i+' / '+last+' 页 · 已有 '+loaded.size+' 部');
       await guard.permit('scan',active);
       if(!active())break;
       const timer=setTimeout(()=>scanAbort.abort(),25000);
       const before=loaded.size;
       try{
         const r=await fetch(target,{credentials:'same-origin',signal:scanAbort.signal});
         const doc=await guard.response(r,'读取收藏分页');
         if(!active())break;
         inspect(doc);
       }finally{clearTimeout(timer)}
       if(loaded.size===before)throw Error('分页内容重复，已停止');
       seen.add(i);
     }
     tell((active()?'已读取 ':'已停止，已读取 ')+loaded.size+' 部'+(total&&total!==loaded.size?'，页面标注 '+total+' 部，请核对分页':'')+'。可点击“全选已读取”');
   }catch(e){tell('已读取 '+loaded.size+' 部 · '+(guard.hold?.reason||(e.name==='AbortError'?'已停止或读取超时':e.message)))}
   finally{busy=false;q('#load').textContent='重新读取全部收藏'}
 };
})().catch(e=>{
 if(PJD.guard.live(e))console.error('PJD 初始化未完成',e);
});

