'use strict';
// Only a manager request to the top frame of its newly created tab starts a read.
// The site may normalize the slug and remove the fragment. Bind the first request
// to a random batch owner and this document, independently of the URL fragment.
(()=>{
 const match=location.pathname.match(/^\/(album|photo)\/(\d{1,15})(?:\/|$)/);
 const tagged=/^#pjd-catalog-[a-f0-9-]{36}$/;
 if(window!==window.top||!match||(location.hash&&!tagged.test(location.hash)))return;
 const [,kind,id]=match,initialTag=location.hash,docKey=crypto.randomUUID();
 let retired=false,owner='',tag='',ready=false;
 window.addEventListener('pagehide',()=>{retired=true});
 PJD.guard.ready.then(()=>{ready=true});
 const site=PJD.host;
 const domains=['18comic.vip','18comic.org','jmdanjonproxy.vip','jmdanjonproxy.xyz','jmapiproxy3.cc','jmapiproxy1.cc'];
 function reader(doc,cid){
   const canonical=doc.querySelector('meta[property="og:url"]')?.getAttribute('content');
   if(canonical&&PJD.idOf(canonical,'photo')!==cid)throw Error('阅读页编号不匹配');
   const scripts=Array.from(doc.querySelectorAll('script'),n=>n.textContent).join('\n');
   const parts=[doc];
   for(const m of scripts.matchAll(/base64DecodeUtf8\("([A-Za-z0-9+/=]+)"\)/g)){
     const decoded=new TextDecoder().decode(Uint8Array.from(atob(m[1]),c=>c.charCodeAt(0)));
     parts.push(PJD.parseHtml(decoded));
   }
   const marker=scripts.match(/\bscramble_id\s*=\s*["']?(\d+)/);
   if(!marker&&Number(cid)>=220980)throw Error('缺少图片布局信息，已停止以免保存错页');
   const cutoff=marker?Number(marker[1]):Number(cid)+1;
   const array=scripts.match(/\bpage_arr\s*=\s*(\[[^\];]*\])/);
   const names=array?JSON.parse(array[1]):[];
   const filename=/^[A-Za-z0-9_-]+\.(?:webp|jpe?g|png)$/i;
   if(!Array.isArray(names)||names.length>4000||names.some(n=>typeof n!=='string'||!filename.test(n)))throw Error('网页图片清单格式不支持');
   const byName=new Map(),byIndex=new Map(),prefix='/media/photos/'+cid+'/';
   let base='',blank='';
   for(const d of parts)for(const img of d.querySelectorAll('img[id^="album_photo"],img[data-page],img[src*="/media/albums/blank"]')){
     for(const attr of ['data-original','data-src','src']){
       const raw=img.getAttribute(attr);if(!raw)continue;
       let u;try{u=new URL(raw,site)}catch{continue}
       if(u.protocol!=='https:'||u.port||u.username||u.password||!domains.some(x=>u.hostname===x||u.hostname.endsWith('.'+x)))continue;
       if(u.pathname.startsWith('/media/albums/blank'))blank=u.origin+prefix;
       if(!u.pathname.startsWith(prefix))continue;
       const name=u.pathname.slice(prefix.length);
       if(!filename.test(name))continue;
       if(u.search&&!/^\?v=\d{1,20}$/.test(u.search))throw Error('图片链接含额外参数，未传给本地服务');
       base=base||u.origin+prefix;
       const address=u.origin+u.pathname+u.search;
       byName.set(name,address);
       const index=img.getAttribute('data-page')||img.getAttribute('id')?.split('_').pop();
       if(/^\d+$/.test(index))byIndex.set(Number(index),address);
       break;
     }
   }
   base=base||blank;
   let urls=[];
   if(names.length&&base)urls=names.map(n=>byName.get(n)||base+n);
   else if(!names.length&&byIndex.size){
     const keys=[...byIndex.keys()].sort((a,b)=>a-b);
     if(keys[0]<=1&&keys.every((x,i)=>x===keys[0]+i))urls=keys.map(i=>byIndex.get(i));
   }
   if(!urls.length||urls.length>4000||new Set(urls).size!==urls.length)throw Error('未识别到完整图片清单，已停止');
   return {cutoff,urls};
 }

 function readBook(){
   const actual=PJD.txt(document.querySelector('.number')).match(/JM\s*(\d+)/i)?.[1];
   if(actual?actual!==id:!PJD.txt(document.querySelector('#book-name')))throw Error('无法核对作品编号');
   const links=[...document.querySelectorAll('a[href*="/photo/"],[data-album]')];
   const targets=new Set(links.map(n=>PJD.idOf(n.getAttribute('href'),'photo')).filter(Boolean));
   const ids=new Set([...targets,...links.map(n=>n.dataset.album).filter(v=>/^\d{1,15}$/.test(v))]);
   const b=PJD.album(document,{id});
   if(!b.chapters.length||b.chapters.some(ch=>!ids.has(ch.id)))throw Error('作品页尚未显示完整章节链接');
   return {title:b.title,author:b.author,expectedPages:b.expectedPages,chapters:b.chapters.map(ch=>({id:ch.id,label:ch.label}))};
 }
 chrome.runtime.onMessage.addListener((m,s,reply)=>{
   if(retired||m?.op!=='pjd:catalogTab'||s.id!==chrome.runtime.id)return;
   const manager=chrome.runtime.getURL('manager.html');
   // Chrome may omit sender.tab for internal tabs.sendMessage delivery.
   if((s.url&&s.url!==manager)||(s.origin&&s.origin!==manager.split('/manager.html')[0])||
      (!s.url&&!s.origin&&s.tab)||!tagged.test(m.tag)||!/^[a-f0-9-]{36}$/.test(m.owner)||
      (initialTag&&initialTag!==m.tag)||(location.hash&&location.hash!==m.tag)||
      m.id!==id||m.kind!==kind||PJD.idOf(location.href,kind)!==id)return;
   if(!owner){
     if(m.action!=='read')return;
     owner=m.owner;tag=m.tag;
   }
   if(m.owner!==owner||m.tag!==tag)return;
   try{
     const reason=PJD.guard.inspect(document);
     if(reason){reply({error:reason,denied:true});return}
     if(m.action==='read')PJD.showTabNotice?.('local',owner);
     if(!ready||document.readyState==='loading'){reply({waiting:true,stage:ready?'等待页面内容':'核对保护状态'});return}
     PJD.guard.check();
     if(m.action==='read'){
       const result=kind==='album'?{book:readBook()}:{pages:reader(document,id)};
       reply({...result,docKey,id,kind,tag});return;
     }
     if(m.docKey!==docKey)return;
     if(m.action==='verify'){
       if(m.finished===true)PJD.releaseTabNotice?.();
       reply({verified:true});return;
     }
     if(m.action!=='move'||!['album','photo'].includes(m.nextKind)||!/^\d{1,15}$/.test(m.nextId)||
        !tagged.test(m.nextTag)||m.nextTag===tag)return;
     if(m.nextKind===kind&&m.nextId===id){reply({error:'重复的章节或作品编号'});return}
     const target=site+'/'+m.nextKind+'/'+m.nextId+m.nextTag;
     retired=true;
     PJD.releaseTabNotice?.();
     reply({moving:true});
     // Reply before navigation tears down this document's message channel.
     location.assign(target);
   }catch(e){reply({error:e.message||'页面读取失败',incomplete:m.action==='read'})}
 });
})();
