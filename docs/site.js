'use strict';
const icons = {
  "globe": "<circle cx=\"12\" cy=\"12\" r=\"9.5\"/><ellipse cx=\"12\" cy=\"12\" rx=\"4\" ry=\"9.5\"/><path d=\"M3 12h18\"/>",
  "down": "M6 9l6 6 6-6",
  "right": "M9 6l6 6-6 6",
  "arrow": "M5 19 19 5M5 5h14v14",
  "github": "<path fill=\"currentColor\" stroke=\"none\" d=\"M12 .7a11.6 11.6 0 0 0-3.67 22.6c.58.1.8-.25.8-.55v-2.2c-3.25.72-3.92-1.37-3.92-1.37-.54-1.36-1.3-1.72-1.3-1.72-1.05-.72.08-.71.08-.71 1.16.09 1.78 1.2 1.78 1.2 1.03 1.78 2.72 1.27 3.4.97.1-.75.41-1.27.75-1.56-2.58-.3-5.3-1.29-5.3-5.75 0-1.27.46-2.3 1.2-3.12-.12-.3-.52-1.49.12-3.08 0 0 1-.32 3.2 1.19a11 11 0 0 1 5.8 0c2.2-1.51 3.2-1.19 3.2-1.19.64 1.59.24 2.78.12 3.08.74.82 1.2 1.85 1.2 3.12 0 4.47-2.72 5.45-5.31 5.74.43.36.79 1.06.79 2.15v3.25c0 .31.21.66.8.55A11.6 11.6 0 0 0 12 .7Z\"/>",
  "menu": "M3 6h18M3 12h18M3 18h18",
  "chrome": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"4.2\"/><path d=\"M12 7.8h9M8.36 14.1l-4.6-8M15.64 14.1l-4.5 7.8\"/>",
  "download": "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  "windows": "<path stroke=\"none\" fill=\"currentColor\" d=\"M1.5 4 10 2.8v8.4H1.5zM11.6 2.6 22 1v10.2H11.6zM1.5 12.8H10v8.4L1.5 20zm10.1 0H22V23l-10.4-1.6z\"/>",
  "play": "<path d=\"M6 3 21 12 6 21Z\" fill=\"currentColor\"/>",
  "eye": "<path d=\"M1.5 12S5 4.5 12 4.5 22.5 12 22.5 12 19 19.5 12 19.5 1.5 12 1.5 12Z\"/><circle cx=\"12\" cy=\"12\" r=\"3.3\"/>",
  "layers": "M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5",
  "folder": "M10 20H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v2M13 21l.6-3.5 5.6-5.6a2 2 0 1 1 2.8 2.8l-5.6 5.6Z",
  "resume": "M3.5 8a9.3 9.3 0 1 1 .3 9M3.5 3v5.5H9m3-1.5v10m-4-4 4 4 4-4",
  "zoom": "<circle cx=\"10\" cy=\"10\" r=\"7.5\"/><path d=\"M16 16l6 6M7 10h6m-3-3v6\"/>",
  "copy": "<rect x=\"8\" y=\"8\" width=\"13\" height=\"13\" rx=\"2\"/><path d=\"M15 5V3H3v12h2\"/>",
  "x": "M5 5l14 14M19 5 5 19",
  "bug": "<rect x=\"6\" y=\"6\" width=\"12\" height=\"15\" rx=\"6\"/><path d=\"m7 2 3 4m7-4-3 4M2 8l4 3m12 0 4-3M2 14h4m12 0h4M2 21l4-4m12 0 4 4m-10-8v7\"/>",
  "bulb": "M9 18c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9H9Zm1 4h4",
  "help": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M9 9a3 3 0 1 1 5 2.2L12 13v1m0 3v.1\"/>",
  "layout": "<rect x=\"2\" y=\"3\" width=\"20\" height=\"18\" rx=\"2\"/><path d=\"M2 9h20M9 9v12\"/>"
};
const $ = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
const node = (tag,text) => Object.assign(document.createElement(tag), {textContent:text});
for (const i of all('[data-icon]')) {
  const d=icons[i.dataset.icon];
  i.setAttribute('aria-hidden','true');
  i.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+
    (d.startsWith('<') ? d : '<path d="'+d+'"/>')+'</svg>';
}
const repo='mojiezhenlinana/Powerful-JM-Downloader';
const root='https://github.com/'+repo;
const api='https://api.github.com/repos/'+repo+'/releases';
const picker=$('.language select');
let lang=new URL(location.href).searchParams.get('lang');
if(!Object.hasOwn(languages,lang)){
  try{ lang=localStorage.getItem('pjd-language'); }catch{}
}
if(!Object.hasOwn(languages,lang)){
  lang=/^zh-(TW|HK|Hant|MO)/i.test(navigator.language)?'zh-TW':/^en/i.test(navigator.language)?'en':'zh-CN';
}
let t,mode='chrome',step=0,online=false,copyTimer;
const fallback={tag_name:'v2.0.10',published_at:'2026-12-29T06:24:42Z',
  assets:['PJD-2.0.10-Chrome.zip','PJD-Service-2.0.10-Windows.zip','PJD-2.0.10.crx','SHA256SUMS.txt'].map(name=>({name,state:'uploaded',size:1}))};
let versions=[fallback];
function renderDownloads(){
  const release=versions[0], tag=release.tag_name;
  $('#version').textContent=tag;
  const version=tag.replace(/^v/,'');
  const names={chrome:'PJD-'+version+'-Chrome.zip',windows:'PJD-Service-'+version+'-Windows.zip',crx:'PJD-'+version+'.crx',sums:'SHA256SUMS.txt'};
  for (const a of all('[data-pkg]')){
    const name=names[a.dataset.pkg];
    const ready=release.assets.some(f=>f.name===name && f.state==='uploaded' && f.size>0);
    a.href=ready ? root+'/releases/download/'+encodeURIComponent(tag)+'/'+name : root+'/releases/latest';
    a.title=ready?name:t.download;
    if(a.querySelector('span'))a.querySelector('span').textContent=ready?t[a.dataset.pkg==='chrome'?'extension':'service']:t.download;
  }
  $('#status').textContent=online?t.source:t.check;
  $('#changes').replaceChildren();
  for(const v of versions.slice(0,4)){
    const item=document.createElement('article'), label=document.createElement('div');
    const date=new Date(v.published_at);
    label.append(node('b',v.tag_name),node('time',date.toLocaleDateString(lang,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'})));
    const summary=(v.body||'').split(/\r?\n/).map(line=>line.replace(/!\[[^\]]*\]\([^)]*\)/g,'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/[*_#\x60]/g,'').trim())
      .filter(line=>line && !/^<|^https?:|^(下载|安装|界面截图|Assets|Downloads?)$/i.test(line)).slice(0,3).join('\n');
    const info=node('p',v.tag_name===fallback.tag_name?t.initial:summary.slice(0,450)||v.name||t.more);
    const link=node('a','↗');
    link.href=root+'/releases/tag/'+encodeURIComponent(v.tag_name);
    link.title=t.more;link.setAttribute('aria-label',t.more+' '+v.tag_name);
    item.append(label,info,link);$('#changes').append(item);
  }
  guideDownload();
}
function guideDownload(){
  const pkg=$('[data-pkg="'+mode+'"]');
  $('#guideDownload').href=pkg.href;
  $('#guideDownload').textContent='↓ '+pkg.querySelector('span').textContent;
}
function guide(){
  clearTimeout(copyTimer);
  $('#guideIntro').textContent=t[mode+'Info'];
  for(const btn of all('[data-mode]'))btn.setAttribute('aria-pressed',btn.dataset.mode===mode);
  $('#steps').replaceChildren();
  t[mode].forEach(([name,body,image],i)=>{
    const btn=document.createElement('button');
    btn.setAttribute('aria-pressed',i===step);
    btn.append(node('span','0'+(i+1)),node('b',name));
    if(i===step){
      btn.append(node('small',body));
      $('#shot').src='guide/'+image+'.png';
      $('#shot').alt=name;
      $('#zoom').setAttribute('aria-label',t.zoom+' · '+name);
    }
    btn.onclick=()=>{step=i;guide();$('#steps').children[i].focus({preventScroll:true})};
    $('#steps').append(btn);
  });
  $('#copy').hidden=mode!=='chrome';$('#copy span').textContent=t.copy;
  guideDownload();
}
function translate(){
  t=languages[lang];
  document.documentElement.lang=lang;
  picker.value=lang;$('#language').textContent=picker.selectedOptions[0].textContent;
  document.title='Powerful JM Downloader · '+t.heading;
  for(const e of all('[data-t]'))e.textContent=t[e.dataset.t];
  $('#manual').href=root+({'zh-CN':'#下载安装教程','en':'/blob/main/README.en.md','zh-TW':'/blob/main/README.zh-TW.md'}[lang]);
  renderDownloads();guide();coverLabels();
}
picker.onchange=()=>{
  lang=picker.value;
  try{localStorage.setItem('pjd-language',lang)}catch{}
  const u=new URL(location.href);u.searchParams.set('lang',lang);
  history.replaceState(null,'',u);translate();
};
for(const btn of all('[data-mode]'))btn.onclick=()=>{mode=btn.dataset.mode;step=0;guide()};
$('#copy').onclick=async()=>{
  try{
    await navigator.clipboard.writeText('chrome://extensions/');
    $('#copy span').textContent=t.copied;
    clearTimeout(copyTimer);copyTimer=setTimeout(()=>$('#copy span').textContent=t.copy,3000);
  }catch{window.prompt(t.copy,'chrome://extensions/')}
};
function menu(open){
  $('.menu').setAttribute('aria-expanded',open);$('#nav').classList.toggle('open',open);
}
$('.menu').onclick=()=>menu(!$('#nav').classList.contains('open'));
document.addEventListener('click',e=>{if(!e.target.closest('.menu'))menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
const dialog=$('#viewer');
function display(title,src,caption){
  $('.modalBar b').textContent=title;
  $('#viewer img').src=src;$('#viewer img').alt=title;
  $('#viewer p').textContent=caption;
  dialog.setAttribute('aria-label',title);dialog.showModal();
}
$('#watch').onclick=()=>display(t.watch,'demo.gif',t.offline);
$('#zoom').onclick=()=>display($('#shot').alt,$('#shot').src,'');
$('#close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
dialog.onclose=()=>$('#viewer img').removeAttribute('src');
const reader=$('#reader'),books=all('.volume'),jacket=$('#reader .jacket');
let position=0,start;
function coverLabels(){
  books.forEach((btn,i)=>{
    btn.setAttribute('aria-label',[t.titles[i],t.volumes[i],t.genre[i]].join(' · '));
    btn.querySelector('strong').textContent=t.titles[i];
    btn.querySelector('.vol-no').textContent=t.volumes[i];
    const source=btn.parentElement.querySelector('.catalog');
    source.title=t.catalog+' · '+t.titles[i];
    btn.querySelector('.caption').textContent=t.genre[i];
  });
  for(const [key,sel] of Object.entries({prev:'#prev',next:'#next',close:'.exit'}))
    $(sel).setAttribute('aria-label',t[key]);
  $('#close').setAttribute('aria-label',t.close);
}
function showCover(n){
  position=(n+books.length)%books.length;
  const book=books[position],entry=book.parentElement;
  const name=t.titles[position]+' · '+t.volumes[position];
  $('#cover-name').textContent=name;
  jacket.alt=name;
  jacket.src=book.querySelector('img').src;
  $('#authors').textContent=entry.querySelector('small').textContent;
  const source=entry.querySelector('.catalog');
  $('#book-source').href=source.href;
  $('#book-source').textContent=t.catalog+' · '+source.textContent;
  $('.turn span').textContent=(position+1)+' / '+books.length;
  if(!reader.open)reader.showModal();
  else if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    jacket.animate([{transform:'perspective(800px) rotateY(-10deg)',opacity:.65},{transform:'none',opacity:1}],{duration:210});
}
books.forEach((b,i)=>b.onclick=()=>showCover(i));
$('.exit').onclick=()=>reader.close();
$('#prev').onclick=()=>showCover(position-1);
$('#next').onclick=()=>showCover(position+1);
reader.onclick=e=>{if(e.target===reader)reader.close()};
reader.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();showCover(position+(e.key==='ArrowRight'?1:-1));
  }
};
jacket.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  start=e.clientX;jacket.setPointerCapture(e.pointerId);
};
jacket.onpointerup=e=>{
  if(!e.isPrimary||start==null)return;
  const dx=e.clientX-start;start=null;
  if(Math.abs(dx)>42)showCover(position-Math.sign(dx));
};
jacket.onpointercancel=()=>{start=null};
const sections=all('nav a').map(a=>[a,$(a.getAttribute('href'))]);
function markSection(){
  const bottom=scrollY+innerHeight>=document.documentElement.scrollHeight-3;
  const active=bottom?sections.at(-1):sections.findLast(([,section])=>section.getBoundingClientRect().top<=innerHeight*.33);
  for(const entry of sections){
    if(entry===active)entry[0].setAttribute('aria-current','location');
    else entry[0].removeAttribute('aria-current');
  }
}
addEventListener('scroll',markSection,{passive:true});markSection();
translate();

// Keep all links tied to one release. Release text never becomes HTML.
async function request(suffix){
  const response=await fetch(api+suffix,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(7500)});
  if(!response.ok)throw Error('GitHub API');
  return response.json();
}
function valid(v){
  return v&&!v.draft&&!v.prerelease&&/^v?\d+(\.\d+){1,3}$/.test(v.tag_name)&&Array.isArray(v.assets)&&Number.isFinite(Date.parse(v.published_at));
}
(async()=>{
  try{
    const [latest,list]=await Promise.allSettled([request('/latest'),request('?per_page=12')]);
    const history=Array.isArray(list.value)?list.value.filter(valid):[];
    const current=valid(latest.value)?latest.value:history[0];
    if(!current)return;
    versions=[current,...history.filter(v=>v.tag_name!==current.tag_name)];
    online=true;renderDownloads();
  }catch{/* Keep the bundled, verified package links. */}
})();
