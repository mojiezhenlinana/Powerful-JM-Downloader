
globalThis.PJD=(()=>{
 const host='https://18comic.vip';
 const compact=s=>(s||'').replace(/\s+/g,' ').trim();
 const txt=n=>compact(n?.textContent);
 const uniq=a=>[...new Set(a.filter(Boolean))];
 function url(s){
   if(!s)return null;
   try {const u=new URL(s,host); if(u.origin===host&&!u.username&&!u.password)return u}catch{}
   return null;
 }
 function idOf(s,kind='album'){return url(s)?.pathname.match(new RegExp('^/'+kind+'/(\\d+)(?:/|$)'))?.[1]}
 function author(n){return uniq([...n.querySelectorAll('[data-type="author"] a,a[href*="/author/"]')].map(txt)).join('、')||txt(n.querySelector('[data-type="author"]'))}
 function cards(d){
   const result=[];
   for(const n of d.querySelectorAll('[id^="favorites_album_"],[id^="favorite_album_"]')){
     const links=[...n.querySelectorAll('a[href]')].filter(a=>idOf(a.getAttribute('href')));
     const a=links.find(a=>a.querySelector('img,picture'))||links[0];
     if(!a)continue;
     const id=idOf(a.getAttribute('href'));
     const title=txt(n.querySelector('.video-title,.title-truncate,.album-title'))||compact(a.getAttribute('title')||n.querySelector('img')?.alt)||'JM'+id;
     result.push({n,link:a,item:{id,title,author:author(n)}});
   }
   return result;
 }
 function safe(s,max=105){
   const clean=compact(String(s)).normalize('NFC').replace(/[\\/:*?"<>|\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'_');
   let v=clean.slice(0,max).replace(/[\uD800-\uDBFF]$/,'').replace(/[ .]+$/,'');
   if(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(v))v='_'+v;
   return v||'_';
 }
 const previousRule='[{id}] [{author}] {title}';
 const defaults={rule:'[{author}] {title}',format:'smart',layout:'flat',threads:1,skip:true,gentle:true};
 function naming(item,opt){
   const info={id:'JM'+item.id,number:item.id,title:item.title||'无标题',author:item.author||'未知作者',index:String(item.index||1).padStart(3,'0'),date:item.date||new Date().toLocaleDateString('sv-SE')};
   let str=opt.rule.trim().replace(/\.zip$/i,'');
   if(!str||/[{}]/.test(str.replace(/\{(id|number|author|title|index|date)\}/g,'')))throw Error('请输入有效模板，仅使用下方列出的变量');
   // Remove an author label already embedded in a site title, preserving release tags.
   if(str.includes('{author}')&&str.includes('{title}')){
     const same=(a,b)=>compact(a).normalize('NFKC').toLowerCase()===compact(b).normalize('NFKC').toLowerCase();
     const label=info.title.match(/^\s*[\[【]([^\]】]+)[\]】]\s*(.+)$/);
     if(label&&same(label[1],info.author))info.title=label[2];
   }
   const base=safe(str.replace(/\{(\w+)\}/g,(_,key)=>info[key]),opt.layout==='book'?80:105);
   return {folder:opt.layout==='author'?safe(info.author,50):opt.layout==='book'?base:'',base};
 }
 function parseHtml(html){
   const t=document.createElement('template'); t.innerHTML=html; return t.content;
 }
 function album(html,item){
   const d=typeof html==='string'?parseHtml(html):html;
   const actual=txt(d.querySelector('.number')).match(/JM(\d+)/i)?.[1];
   if(actual&&actual!==item.id)throw Error('作品编号不一致');
   const name=txt(d.querySelector('#book-name'));
   const chapters=new Map();
   for(const n of d.querySelectorAll('[data-album],.episode a[href*="/photo/"],.btn-toolbar a[href*="/photo/"],.series a[href*="/photo/"]')){
     const id=n.dataset.album||idOf(n.getAttribute('href'),'photo');
     const m=txt(n).match(/第\s*(\d+(?:\.\d+)?)\s*[話话章节回卷集](?:\s*(.*))?/);
     if(!/^\d+$/.test(id)||(!m&&!n.closest('.episode,.series,.episode-list')))continue;
     let label=(m?.[0]||txt(n)).replace(/\s*\d{4}[-/]\d{1,2}[-/]\d{1,2}.*$/,'').trim();
     if(!chapters.has(id))chapters.set(id,{id,order:m?Number(m[1]):chapters.size+1,label});
   }
   if(!chapters.size){
     const ids=uniq([...d.querySelectorAll('a[href*="/photo/"]')].map(a=>idOf(a.getAttribute('href'),'photo')));
     if(!name&&!actual)throw Error('作品页不可用，请检查网站登录状态或验证提示');
     if(ids.length>1||d.querySelectorAll('[data-album]').length>1)throw Error('章节列表无法完整识别，已停止');
     chapters.set(item.id,{id:ids[0]||item.id,label:'第01话',order:1});
   }
   const countText=txt(d.querySelector('.pagecount')).replace(/[,，]/g,'');
   const expectedPages=Number(countText.match(/(?:頁數|页数)\s*[:：]?\s*(\d+)/)?.[1]||0);
   return {...item,expectedPages,title:name||item.title,author:author(d)||item.author,chapters:[...chapters.values()].sort((a,b)=>a.order-b.order)};
 }
 // Resolve the API at the time of the call. Chrome can invalidate the
 // extension between the preflight and either a synchronous or async result.
 async function storage(op,value){
   const guard=globalThis.PJD.guard;
   if(guard&&!guard.live())throw Error(guard.hold.reason);
   try{
     const result=await (PJD.bridge?PJD.bridge.store(op,value):chrome.storage.local[op](value));
     if(guard&&!guard.live())throw Error(guard.hold.reason);
     return result;
   }catch(e){
     if(guard&&!guard.live(e))throw Error(guard.hold.reason);
     throw e;
   }
 }
 const read=async(key,otherwise)=>(await storage('get',key))[key]??otherwise;
 const put=(key,value)=>storage('set',{[key]:value});
 function checkResponse(r){
   if(!r.ok||!url(r.url)||/\/login\b/.test(r.url))throw Error('网站返回 '+r.status+'，请确认已登录且能正常阅读');
 }
 const waitDefaults=Object.freeze({hover:100,album:1200,scan:1200,reader:350,page:150});
 const validWait=v=>Number.isSafeInteger(v)&&v>=0&&v<=2147483647;
 function normalizeWaits(values){
   const result={...waitDefaults};
   for(const k of Object.keys(result))if(validWait(values?.[k]))result[k]=values[k];
   return Object.freeze(result);
 }
 return {waitDefaults,validWait,normalizeWaits,host,txt,url,previousRule,idOf,defaults,safe,naming,parseHtml,album,cards,read,put,storage,checkResponse};
})();
