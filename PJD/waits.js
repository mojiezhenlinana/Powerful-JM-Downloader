'use strict';
// Shared by the favorites shadow panel and the download manager.
PJD.bindWaits=function($){
 const guard=PJD.guard,keys=Object.keys(PJD.waitDefaults);
 const inputs=keys.map(k=>$('delay-'+k));
 const save=$('delaySave'),reset=$('delayReset'),zero=$('delayZero'),note=$('delayNote');
 let dirty=false,saving=false;
 const show=(message,warn=false)=>{
   note.textContent=message;
   note.setAttribute('data-warn',String(warn));
 };
 const fill=values=>inputs.forEach((input,i)=>{input.value=String(values[keys[i]])});
 function status(prefix=''){
   const fast=inputs.some(input=>input.value==='0');
   show(prefix+(fast?'0 毫秒会增加请求频率，可能触发网站限制。':'缓存命中时立即显示。'),fast);
 }
 guard.watchWaits(values=>{
   if(dirty&&!saving){show('其他页面已更新设置，保存将覆盖该修改。',true);return}
   fill(values);status();
 });
 for(const input of inputs)input.oninput=()=>{dirty=true;status('尚未保存。')};
 reset.onclick=()=>{fill(PJD.waitDefaults);dirty=true;status('已填入默认值，请保存。')};
 zero.onclick=()=>{for(const input of inputs)input.value='0';dirty=true;status('请保存。')};
 save.onclick=async event=>{
   if(!event?.isTrusted||saving||!guard.live())return;
   const values={};
   for(const [i,input] of inputs.entries()){
     const v=Number(input.value);
     if(input.value.trim()===''||!PJD.validWait(v)){
       show('请填写 0 到 2147483647 之间的整数毫秒。',true);
       input.focus();return;
     }
     values[keys[i]]=v;
   }
   const elements=[save,reset,zero,...inputs];
   saving=true;for(const el of elements)el.disabled=true;
   try{
     await PJD.put('waitTimes',values);
     dirty=false;fill(values);status('已保存。');
   }catch(e){show(e.message||'保存失败，请刷新后重试。',true)}
   finally{saving=false;for(const el of elements)el.disabled=false}
 };
};
