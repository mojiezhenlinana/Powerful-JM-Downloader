'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('vm'),fs=require('fs'),crypto=require('crypto');
const base=require('path').resolve(__dirname,'../PJD');
const read=f=>fs.readFileSync(base+'/'+f,'utf8');
const manager='chrome-extension://pjd/manager.html';
function setup(mode='ok',backend=null){
 const steps=[],ops=[],blocked=[],opens=[],moves=[],closed=[],keys=[],controller=new AbortController();
 let seen=0,tab,handler,loads=0,fetches=0;
 const guard={ready:Promise.resolve(),check(){},live:()=>true,permit:async k=>steps.push(k),
   block:async reason=>{blocked.push(reason);throw Error(reason)},inspect:d=>d.denied?'网站要求验证或拒绝访问':''};
 function load(url){
   if(mode==='stripped')url=url.split('#')[0]+'/title';
   if(mode==='wrongHash')url=url.split('#')[0]+'#other';
   handler=null;loads++;let u=new URL(url);
   const isBook=u.pathname.startsWith('/album/'),id=u.pathname.split('/')[2];
   const deny=(mode==='challenge'&&isBook)||(mode==='readerDenied'&&!isBook);
   tab={id:31,url,status:'complete',incognito:false};
   if(mode==='redirect'){tab.url='https://18comic.vip/login';return}
   const a={dataset:{album:'81'},textContent:'第1话',getAttribute:()=>'/photo/81',closest:()=>true};
   if(mode==='differentIds'){a.dataset.album='71';a.textContent='阅读';a.closest=()=>false}
   const img={getAttribute:k=>({'data-original':'https://images.18comic.vip/media/photos/81/1.webp?v=37',id:'album_photo_0'}[k]??null)};
   const doc={denied:deny,readyState:'complete',querySelector(sel){
     if(sel==='#book-name')return {textContent:'Title'};
     if(sel==='.number')return {textContent:'JM'+id};
     if(sel==='.pagecount')return {textContent:'页数：2'};
     return null;
   },querySelectorAll(sel){
     if(sel==='script')return [{textContent:'var page_arr=["1.webp","2.webp"];var scramble_id=220980;var csrf="PRIVATE";'}];
     if(sel.startsWith('img'))return [img];
     if(isBook&&(sel.includes('photo/')||sel.includes('data-album')))return [a];return [];
   }};
   const runtime={getURL:f=>'chrome-extension://pjd/'+f,id:'pjd',onMessage:{addListener:f=>handler=f}};
   const ctx={URL,crypto,atob,TextDecoder,TextEncoder,document:doc,chrome:{runtime},location:{href:url,hash:u.hash,pathname:u.pathname,assign:next=>{moves.push(next);load(next)}},
   performance:{getEntriesByType:()=>[{responseStatus:deny?403:200}]},setTimeout,clearTimeout,addEventListener(){}};
   ctx.window=ctx;ctx.top=ctx;
   vm.createContext(ctx);vm.runInContext(read('common.js'),ctx);ctx.PJD.guard=guard;
   vm.runInContext(read('catalog-tab.js'),ctx);
   if(mode==='canonical'){ctx.location.href=tab.url=url.replace('#','/title#');ctx.location.pathname+='/title'}
   if(mode==='cancel')controller.abort();
 }
 const tabs={create:async spec=>{opens.push(spec);load(spec.url);return tab},
 get:async id=>{assert.equal(id,31);if(mode==='initial'&&!seen++)return {id:31,url:'',status:'complete'};if(mode==='gone')throw Error('closed');return tab},
 remove:async id=>{closed.push(id)},
 sendMessage:async(id,m,options)=>{
   assert.equal(id,31);assert.equal(options.frameId,0);
   if(!handler)throw Error('No receiver');
   let reply;
   const sender={id:'pjd',url:manager,tab:{id:22}};
   if(mode==='sender'||mode==='minimal')delete sender.tab;
   if(mode==='minimal')delete sender.url;
   if(mode==='foreignSender')sender.url='https://18comic.vip/album/71';
   const pending=handler(m,sender,r=>{reply=r});
   if(pending===true)await new Promise(r=>setImmediate(r));
   if(mode==='reload'&&reply?.book)load(tab.url);
   if(mode==='takeover'&&reply?.book)tab.url='https://18comic.vip/album/84';
   if(mode==='lost'&&reply?.moving)throw Error('port closed');return reply;
 }};
 const c={PJD:{guard,host:'https://18comic.vip'},URL,crypto,TextEncoder,DOMException,AbortController,chrome:{tabs},setTimeout,clearTimeout,
 fetch:async()=>{fetches++;throw Error('old extension fetch is forbidden in this offline fixture')}};
 vm.runInNewContext(read('session.js'),c);
 const send=async m=>{
   ops.push(m);
   if(backend)return backend(m);
   if(m.op==='plan')return {key:'k',ids:mode==='batch'?['71','72']:[mode==='foreign'?'999':'71'],gentle:false};
   if(m.op==='catalog')return {accepted:true};
   if(m.op==='commit')return {running:true};
   return {cancelled:true};
 };
 const items=[{id:'71',title:'T',author:'A'}];
 if(mode==='batch')items.push({id:'72',title:'T2',author:'B'});
 const run=()=>c.PJD.prepareChrome({op:mode==='batch'?'resume':'submit',items,opt:{format:'png',layout:'flat',rule:'{id}',gentle:false}},items,send,controller.signal,()=>{});
 return {run,steps,ops,opens,moves,closed,blocked,fetches:()=>fetches,load,listener:()=>handler};
}
{
 test('visible dedicated tab, same tab for chapter, no extension fetch or raw page transfer',async()=>{
   const s=setup();assert((await s.run()).running);
   assert.equal(s.fetches(),0);assert.equal(s.opens.length,1);assert(s.opens[0].active);
   assert.equal(s.moves.length,1);assert.equal(new URL(s.moves[0]).pathname,'/photo/81');
   assert.deepEqual(s.ops.map(x=>x.op),['plan','catalog','commit']);assert.deepEqual(s.steps,['album','reader']);
   assert.equal(s.ops[1].urls.length,2);assert.doesNotMatch(JSON.stringify(s.ops),/csrf|PRIVATE|<script|cookie/i);
   assert.deepEqual(s.closed,[31]);
 });
 test('resume two works with one visible tab and one handoff',async()=>{
   const s=setup('batch');assert((await s.run()).running);
   assert.equal(s.fetches(),0);assert.equal(s.opens.length,1);assert.equal(s.moves.length,3);
   assert.deepEqual(s.ops.map(x=>x.op),['plan','catalog','catalog','commit']);
   assert.deepEqual(s.steps,['album','reader','album','reader']);
   assert.equal(s.ops[0].mode,'resume');assert.deepEqual(s.closed,[31]);
 });
 for(const mode of ['sender','minimal','initial','lost','canonical','stripped','differentIds'])test(mode+' completes once',async()=>{
   const s=setup(mode);assert((await s.run()).running);assert.equal(s.opens.length,1);assert.equal(s.moves.length,1);
   assert.deepEqual(s.ops.map(x=>x.op),['plan','catalog','commit']);assert.deepEqual(s.closed,[31]);
 });
 for(const mode of ['foreignSender','wrongHash','reload','challenge','readerDenied','redirect','takeover','gone','foreign','cancel'])test(mode+' leaves the page and queue alone',async()=>{
   const s=setup(mode);await assert.rejects(s.run);
   assert.equal(s.fetches(),0);assert.equal(s.opens.length,mode==='foreign'?0:1);
   assert.deepEqual(s.ops.map(x=>x.op),['plan','cancelPlan']);
   assert.equal(s.closed.length,0);
   if(['challenge','readerDenied'].includes(mode))assert.equal(s.blocked.length,1);
   if(mode!=='readerDenied')assert.equal(s.moves.length,0);
 });
 test('ordinary user pages and preview frames not claimed',()=>{
   const s=setup();s.load('https://18comic.vip/album/71');
   s.listener()?.({op:'pjd:catalogTab',kind:'album',id:'71',tag:'#pjd-catalog-'+crypto.randomUUID(),action:'read'}, {id:'wrong'},()=>assert.fail('wrong sender'));
   assert(!s.moves.length);
   s.load('https://18comic.vip/photo/81#pjd-'+crypto.randomUUID());assert(!s.listener());
 });
}
