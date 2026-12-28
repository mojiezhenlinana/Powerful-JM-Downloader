const vm=require('vm'),fs=require('fs'),assert=require('assert/strict'),crypto=require('crypto');
const src=f=>fs.readFileSync((require('path').resolve(__dirname,'../PJD'))+'/'+f,'utf8');
const evt=()=>{let a=new Set;return {addListener:f=>a.add(f),removeListener:f=>a.delete(f),emit(...args){for(const f of [...a])f(...args)},count:()=>a.size}};
const empty=()=>({style:{},setAttribute(){},append(x){this.child=x},remove(){this.removed=true},addEventListener(k,f){this[k]=f}});
function setup(mode,kind,active=true){
 const events={},owner=crypto.randomUUID(),tag='#pjd-'+(mode==='local'?'catalog-':'')+crypto.randomUUID();
 const loc=new URL('https://18comic.vip/'+kind+'/45'+tag);
 const sender={id:'pjd',url:'chrome-extension://pjd/'+(mode==='local'?'manager':'worker')+'.html'};
 const port={onMessage:evt(),onDisconnect:evt(),disconnect(){this.onDisconnect.emit()}};
 const runtime={id:'pjd',onMessage:evt(),connect:()=>port,getURL:s=>'chrome-extension://pjd/'+s};
 const page={crypto,URL,location:loc,chrome:{runtime},navigator:{userActivation:{hasBeenActive:active}},document:{readyState:'complete',documentElement:empty(),createElement:empty,querySelector:s=>s==='.number'?{textContent:'JM45'}:null,querySelectorAll:()=>[{dataset:{album:'46'},getAttribute:()=>'/photo/46'}]},
 addEventListener(k,f){(events[k]??=evt()).addListener(f)},removeEventListener(k,f){events[k]?.removeListener(f)}};
 page.window=page.top=page;
 vm.createContext(page);
 const run=f=>vm.runInContext(src(f),page);
 run('common.js');
 page.PJD.guard={ready:Promise.resolve(),check(){},live:()=>true,inspect:()=>''};
 page.PJD.album=()=>({chapters:[{id:'46'}]});
 run('download-book.js');run('catalog-tab.js');
 const test=()=>{const e={preventDefault(){this.stopped=true}};events.beforeunload?.emit(e);return !!e.stopped&&!!e.returnValue};
 const msg=data=>{let out;runtime.onMessage.emit({op:'pjd:catalogTab',owner,id:'45',tag,kind,...data},sender,x=>{out=x});return out};
 return {page,port,events,test,msg,owner,loc,run,mode,kind};
}
(async()=>{
 for(const [mode,kind] of [['local','album'],['local','photo'],['browser','album'],['browser','photo']]){
  for(const exit of ['stop','move','late','finish']){
   const {page,port,test,msg,owner,loc}=setup(mode,kind);
   await Promise.resolve();
   assert(!test());
   let key;
   if(mode==='browser'){
     if(kind==='photo')key=page.PJD.claimReader(owner).key;
     else key=msg({op:'pjd:readBook'}).key;
   }else{
     let r=msg({action:'read'});
     if(kind==='photo'){
       page.document.querySelectorAll=(sel)=>sel==='script'?[{textContent:'var page_arr=["1.png"];var scramble_id=220980;'}]:[{getAttribute:()=> 'https://18comic.vip/media/photos/45/1.png'}];
       r=msg({action:'read'});
     }
     key=r.docKey;
   }
   assert(key);
   if(exit!=='late'){
    port.onMessage.emit({show:mode});
    assert(test(),mode+' '+kind+' should request confirmation');assert(test(),'staying must preserve guard');
   }
   if(exit==='move'||exit==='late'){
    loc.assign=()=>assert(!test(),'PJD must disarm before navigating');
    if(mode==='local')assert(msg({action:'move',docKey:key,nextKind:'photo',nextId:'46',nextTag:'#pjd-catalog-'+crypto.randomUUID()}).moving);
    else assert(msg({op:'pjd:advanceBook',url:loc.href,next:'46',key}).moving);
    port.onMessage.emit({show:mode});
   }else if(exit==='finish'&&mode==='local'){
     assert(msg({action:'verify',docKey:key}).verified);assert(test());
     assert(msg({action:'verify',docKey:key,finished:true}).verified);
   }else if(exit==='finish'&&kind==='photo'){
     assert(!msg({op:'pjd:verifyFinished',key:'bad',url:loc.href}).owned);assert(test());
     assert(msg({op:'pjd:verifyFinished',key,url:loc.href}).owned);
   }else port.disconnect();
   assert(!test(),'leftover confirmation '+exit);
  }
 }
 const a=setup('browser','photo',false);a.page.PJD.claimReader(a.owner);a.port.onMessage.emit({show:'browser'});
 const button=a.page.document.documentElement.child.child;
 assert(button);assert(!a.test());
 a.page.navigator.userActivation.hasBeenActive=true;
 button.click({isTrusted:true,stopPropagation(){},preventDefault(){}});
 assert(a.test());a.port.disconnect();assert(!a.test());
 const b=setup('local','album');b.run('tab-notice.js');const p=b.page.PJD;
 const off=p.protectManager(),other=p.protectManager();assert(b.test());off();assert(b.test());other();assert(!b.test());
 console.log('PASS beforeunload, stay, stop, automatic navigation and close, late message, explicit activation, concurrent manager operations');
})().catch(e=>{console.error(e);process.exitCode=1})
