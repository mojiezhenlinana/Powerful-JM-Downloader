'use strict';
// Only the extension worker can request a directory or advance its dedicated tab.
 // Each document receives a new private identifier. A manually navigated or
 // reloaded tab cannot be redirected by an old batch.
(()=>{
 if(window!==window.top)return;
 // Arm only after the live owner acknowledges this dedicated document.
 let noticeStarted=false;
 PJD.showTabNotice=(mode,key)=>{
   if(noticeStarted||!key||!document.documentElement||!chrome.runtime.connect)return;
   noticeStarted=true;
   try{
     const port=chrome.runtime.connect({name:'pjd:notice:'+mode+':'+key});
     let banner,button,ended=false;
     const ask=event=>{
       if(ended||!chrome.runtime?.id||window.navigator?.userActivation?.hasBeenActive===false)return;
       event.preventDefault();event.returnValue=true;
     };
     const activated=event=>{
       if(event&&event.target===button)return;
       if(!button||!window.navigator?.userActivation?.hasBeenActive)return;
       button.textContent='已启用关页确认';
       button.disabled=true;button.style.cursor='default';
       window.removeEventListener?.('click',activated,true);
       window.removeEventListener?.('keyup',activated,true);
     };
     const clear=()=>{
       ended=true;
       window.removeEventListener?.('beforeunload',ask);
       window.removeEventListener?.('click',activated,true);
       window.removeEventListener?.('keyup',activated,true);
       banner?.remove();banner=button=null;
     };
     PJD.releaseTabNotice=clear;
     port.onDisconnect.addListener(()=>{void chrome.runtime.lastError;clear()});
     window.addEventListener('pagehide',()=>{clear();port.disconnect()},{once:true});
     port.onMessage.addListener(m=>{
       if(ended||m?.show!==mode||banner)return;
       window.addEventListener('beforeunload',ask);
       banner=document.createElement('div');
       banner.setAttribute('role','status');
       banner.style.cssText='all:initial;position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;box-sizing:border-box;max-width:94vw;width:max-content;padding:10px 16px;border:1px solid #d88638;border-radius:9px;background:#28201bf5;color:#ffdfba;font:600 14px/1.5 system-ui,sans-serif;text-align:center;box-shadow:0 4px 16px #0005;pointer-events:none';
       banner.textContent=mode==='local'?'PJD 正在准备下载清单，请勿关闭或刷新此页和管理器。可切换标签页。':'PJD 下载专用页，请勿关闭或刷新。可切换标签页，整批成功后此页会自动关闭。';
       if(window.navigator?.userActivation?.hasBeenActive===false){
         button=document.createElement('button');button.type='button';
         button.textContent='启用关页确认';
         button.title='Chrome 需要你先与此页面交互，才可能在关闭或刷新时弹出确认。';
         button.style.cssText='all:initial;display:inline-block;pointer-events:auto;cursor:pointer;padding:5px 10px;margin-left:10px;background:#ffad58;color:#261909;border-radius:6px;font:600 13px/1.5 system-ui,sans-serif';
         button.addEventListener('click',e=>{
           e.stopPropagation();e.preventDefault();
           if(e.isTrusted)activated();
         });
         window.addEventListener('click',activated,true);
         window.addEventListener('keyup',activated,true);
         banner.append(button);
       }
       document.documentElement.append(banner);
     });
   }catch{} // A missing reminder must not fail a download.
 };

 const tokenPattern=/^pjd-[a-f0-9-]{36}$/;
 const photo=!!PJD.idOf(location.href,'photo');
 if(photo&&!tokenPattern.test(location.hash.slice(1)))return;
 const documentKey=crypto.randomUUID();
 // Only the private reader channel can claim a chapter for this batch.
 if(photo)PJD.claimReader=key=>{
   owner=key;PJD.showTabNotice('browser',owner);
   return {id:PJD.idOf(location.href,'photo'),key:documentKey,url:location.href,photo:true};
 };
 let owner=null;
 window.addEventListener?.('pagehide',()=>{owner=null});
 chrome.runtime.onMessage.addListener((m,sender,reply)=>{
   if(sender.id!==chrome.runtime.id||sender.tab||!m||m.id!==PJD.idOf(location.href,photo?'photo':'album'))return;
   if(m.op==='pjd:verifyFinished'){
     const owned=photo&&!!owner&&m.owner===owner&&m.key===documentKey&&m.url===location.href&&
       PJD.guard.live()&&!PJD.guard.hold&&!PJD.guard.inspect(document);
     if(owned)PJD.releaseTabNotice?.();
     reply({owned});return;
   }
   if(m.op==='pjd:advanceBook'){
     if(!owner||m.key!==documentKey||m.owner!==owner||(photo?m.url.split('#')[0]!==location.href.split('#')[0]:m.url!==location.href)||
        typeof m.next!=='string'||!/^\d+$/.test(m.next)||(m.next===m.id&&photo===!!m.readerToken))return;
     if(m.readerToken&&!tokenPattern.test(m.readerToken))return;
     const reason=PJD.guard.inspect(document);
     if(reason){reply({denied:true,error:reason});return}
     if(PJD.guard.hold||!PJD.guard.live()){reply({error:'下载已暂停'});return}
     owner=null;
     PJD.releaseTabNotice?.();
     const url=PJD.host+(m.readerToken?'/photo/'+m.next+'#'+m.readerToken:'/album/'+m.next);
     try{location.assign(url);reply({moving:true})}
     catch{reply({error:'无法切换到下一部作品'})}
     return;
   }
   if(photo||m.op!=='pjd:readBook')return;
   const id=m.id;
   try{
     const reason=PJD.guard.inspect(document);
     if(reason){reply({id,denied:true,error:reason});return}
     if(document.readyState==='loading'&&m.owner){reply({id,waiting:true});return}
     if(document.readyState==='loading')throw Error('作品页尚未载入');
     const actual=PJD.txt(document.querySelector('.number')).match(/JM(\d+)/i)?.[1];
     if((actual&&actual!==id)||(!actual&&!PJD.txt(document.querySelector('#book-name'))))throw Error('无法确认作品编号');
     const data=PJD.album(document,{id});
     // Never infer a chapter from a work number on a partially loaded page.
     const links=new Set([...document.querySelectorAll('a[href*="/photo/"],[data-album]')].map(n=>
       n.dataset.album||PJD.idOf(n.getAttribute('href'),'photo')).filter(Boolean));
     if(!data.chapters.length||data.chapters.some(c=>!links.has(c.id)))throw Error('未找到完整的章节链接');
     if(m.owner){owner=m.owner;PJD.showTabNotice('browser',owner)}
     reply({id,book:data,...(m.owner?{key:documentKey,url:location.href}:{})});
   }catch(e){reply({id,error:e.message||'无法读取作品目录'})}
 });
})();
