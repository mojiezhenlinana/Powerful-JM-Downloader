'use strict';
(()=>{
 const {safe}=PJD;
 PJD.defaults.rule='[{author}] {title} ({series})';
 const compact=s=>String(s||'').replace(/\s+/g,' ').trim();
 const norm=s=>compact(s).normalize('NFKC').toLowerCase();
 function fields(item){
   const raw=compact(item.title)||'无标题';
   let author=compact(item.author),title=raw,circle='',group='',event='',language='',series='';
   const tags=[];
   const classify=s=>{
     if(/(?:[漢汉]化|翻[譯译]|掃圖|扫图|嵌字|字幕|翻[訳譯译])(?:組|组|社|團|团|部|班|工作室)|[漢汉]化$|scanlations?$/i.test(s)&&!/^(?:中国|中國|中文|中国語|中國語|簡體|简体|繁體|繁体)/.test(s)){
       group=group?group+'、'+s:s;return true;
     }
     if(/^(?:chinese|english|japanese|korean|中文|中国|中國|汉语|漢語|简体|簡體|繁体|繁體|日文|日語|日语|韓文|韩文|英文|英語|英语)(?:語|语|中文|版|翻訳|翻译|翻譯|汉化|漢化|修正版|\s)*$/i.test(s)){
       language=language?language+'、'+s:s;return true;
     }
     if(/^(?:C\s*\d{2,4}|COMIC1.*|COMITIA.*|コミケ.*|例大祭.*|(?:Fancy Frontier|FF)\s*\d+)$/i.test(s)){event=s;return true}
     return false;
   };
   // Consume complete edge tokens only. Keep brackets and punctuation inside the title.
   for(;;){
     const m=title.match(/^\s*\\?(?:[\[【［]([^\]】］]+)[\]】］]|[（(]([^()（）]+)[）)])\s*/);
     if(!m||!title.slice(m[0].length).trim())break;
     const s=compact(m[1]||m[2]);
     if(!classify(s)){
       if(m[2])break;
       const pair=s.match(/^(.+?)\s*[（(]([^()（）]+)[）)]$/);
       if(pair){circle=compact(pair[1]);author=compact(pair[2])}
       else if(norm(s)===norm(author)||norm(s)===norm(circle)){}
       else if(/^(?:DL版|Digital|カラー|全彩|无修正|無修正|修正版|新装版|重置版|無碼|无码)$/i.test(s))tags.push(s);
       else if(!author||author==='未知作者')author=s;
       else tags.push(s);
     }
     title=title.slice(m[0].length).trim();
   }
   for(;;){
     const m=title.match(/\s*\\?(?:[\[【［]([^\[【［\]】］]+)[\]】］]|[（(]([^()（）]+)[）)])\s*$/);
     if(!m||!title.slice(0,m.index).trim())break;
     const s=compact(m[1]||m[2]);
     if(!classify(s)){
       if(m[1])tags.push(s);
       else if(series||/^(?:第?\s*\d+|[上中下前後后続续](?:編|篇|卷|集|部|章)|完結|完结|修正版|ver\.|vol\.|part\s*\d)/i.test(s))break;
       else series=s;
     }
     title=title.slice(0,m.index).trim();
   }
   return {id:'JM'+item.id,number:String(item.id),author:author||'未知作者',title:title||raw,
     raw,circle,group,event,language,series,tags:tags.join('、'),index:String(item.index||1).padStart(3,'0'),
     date:item.date||new Date().toLocaleDateString('sv-SE')};
 }
 PJD.titleFields=fields;
 PJD.naming=(item,opt)=>{
   const info=fields(item),rule=opt.rule.trim().replace(/\.zip$/i,'');
   if(!rule||/[{}]/.test(rule.replace(/\{(?:id|number|author|title|raw|circle|event|group|language|series|tags|index|date)\}/g,'')))throw Error('请使用列出的文件名字段');
   const cleaned=rule.replace(/\[\s*\{(\w+)\}\s*\]|【\s*\{(\w+)\}\s*】|\(\s*\{(\w+)\}\s*\)|（\s*\{(\w+)\}\s*）/g,
     (all,a,b,c,d)=>info[a||b||c||d]?all:'');
   const str=cleaned.replace(/\{(\w+)\}/g,(_,k)=>info[k]).trim()||info.id;
   const base=safe(str,opt.layout==='book'?80:105);
   return {base,folder:opt.layout==='author'?safe(info.author,50):opt.layout==='book'?base:''};
 };
})();
