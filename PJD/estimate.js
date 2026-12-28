'use strict';
(()=>{
 // A single lightweight clock for visible estimates, independent of status polling.
 const clocks=new Map();
 let timer;
 function duration(ms){
   const s=Math.max(1,Math.ceil(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s/60)%60;
   return (h?h+' 小时 ':'')+(h||m?m+' 分 ':'')+s%60+' 秒';
 }
 function tick(){
   timer=null;
   for(const [el,{end,prefix}] of clocks){
     if(!el.isConnected||el.hidden){clocks.delete(el);continue}
     el.textContent=prefix+(end>Date.now()?duration(end-Date.now()):'正在重新估算…');
   }
   if(clocks.size)timer=setTimeout(tick,1000);
 }
 function show(el,value,group=false){
   clocks.delete(el);
   el.hidden=!value;
   const prefix=group?'本批预计剩余 ':'预计剩余 ';
   el.textContent=typeof value==='number'?prefix+duration(value):value||'';
   if(typeof value==='number'){
     clocks.set(el,{end:Date.now()+value,prefix});
     if(!timer)timer=setTimeout(tick,1000);
   }
 }
 function estimate(jobs,live,paused=false){
   const parts=new Map(),active=jobs.filter(j=>j.status==='active');
   if(!live||paused)return {parts,total:paused?'已暂停估算':''};
   const pending=jobs.filter(j=>j.status==='wait');
   let pages=0,ms=0,known=0,books=0,tail=0,rest=0,lanes=0,missing=0;
   for(const j of active){
     const n=j.newPages??j.count;
     if(j.total){books++;known+=j.total}
     if(j.total&&j.count>=j.total){parts.set(j,'正在打包…');continue}
     lanes++;
     const left=j.total?Math.max(0,j.total-j.count):0;
     if(!j.total)missing++;
     rest+=left;
     if(n>0&&j.elapsed>0){
       pages+=n;ms+=j.elapsed;
       if(left){
         const eta=Math.max(1000,left*j.elapsed/n-(j.sincePage||0));
         parts.set(j,eta);tail=Math.max(tail,eta);continue;
       }
     }
     parts.set(j,j.total?'正在估算剩余时间…':'正在核对总页数…');
   }
   for(const j of pending){
     if(j.total){known+=j.total;books++;rest+=Math.max(0,j.total-j.count)}
     else missing++;
   }
   let total='正在估算本批剩余时间…';
   if(active.length&&!lanes&&!pending.length)total='正在打包…';
   else if(pages&&books&&lanes){
     const avg=known/books;
     const estimate=(rest+missing*avg)*ms/pages/lanes;
     total=(!pending.length&&!missing&&active.every(j=>typeof parts.get(j)==='number'||j.count>=j.total))?tail:Math.max(1000,tail,estimate);
   }
   return {parts,total};
 }
 PJD.eta={estimate,show,duration};
})();

