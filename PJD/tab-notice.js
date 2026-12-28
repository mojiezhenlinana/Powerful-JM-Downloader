'use strict';
// UI only. Respond to a top-level page carrying this live batch's random owner.
// Disconnecting the port removes the banner even if the manager goes away.
PJD.watchTabNotice=(mode,owner,tabId)=>{
 const ports=new Set();
 const listen=p=>{
   const s=p.sender,expected=tabId();
   if(p.name!=='pjd:notice:'+mode+':'+owner||s?.id!==chrome.runtime.id||s.frameId!==0||
      !Number.isInteger(s.tab?.id)||(expected!=null&&s.tab.id!==expected)||
      !(PJD.idOf(s.url,'photo')||PJD.idOf(s.url,'album')))return;
   ports.add(p);
   p.onDisconnect.addListener(()=>{void chrome.runtime.lastError;ports.delete(p)});
   try{p.postMessage({show:mode})}catch{ports.delete(p)}
 };
 chrome.runtime.onConnect.addListener(listen);
 return ()=>{
   chrome.runtime.onConnect.removeListener(listen);
   for(const p of ports)try{p.disconnect()}catch{}
   ports.clear();
 };
};

// Each in-flight submission owns its listener until the backend takes over.
// A manager can close safely after handoff, even while the worker is running.
PJD.protectManager=()=>{
 const ask=event=>{
   if(!chrome.runtime?.id||window.navigator?.userActivation?.hasBeenActive===false)return;
   event.preventDefault();event.returnValue=true;
 };
 window.addEventListener?.('beforeunload',ask);
 return ()=>window.removeEventListener?.('beforeunload',ask);
};
