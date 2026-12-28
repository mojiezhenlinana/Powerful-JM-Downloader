'use strict';
// Offscreen documents have runtime messaging, not direct extension storage APIs.
PJD.bridge={
 async store(method,value){
   const r=await chrome.runtime.sendMessage({op:'pjd:store',method,value});
   if(!r||r.error)throw Error(r?.error||'无法读取后台状态');
   return r.data;
 },
 addListener(fn){
   chrome.runtime.onMessage.addListener((m,s)=>{
     if(m.op==='pjd:settings'&&s.id===chrome.runtime.id&&!s.tab)fn(m.delta,'local');
   });
 }
};
