'use strict';
PJD.encodePage=async function(source,format,original){
 let canvas=source;
 if(source.tagName==='IMG'){
   canvas=document.createElement('canvas');
   canvas.width=source.naturalWidth;canvas.height=source.naturalHeight;
   canvas.getContext('2d').drawImage(source,0,0);
 }
 const encode=(type,quality)=>new Promise((ok,no)=>{
   try{canvas.toBlob(b=>ok(b?.size&&b.type===type?b:null),type,quality)}
   catch{no(Error('浏览器无法读取跨域画面，已停止本部作品'))}
 });
 let b;
 if(format==='smart'){
   // Compare full-size encodes. Raw bytes are never used for canvas-based pages.
   const webp=await encode('image/webp',.88);
   const jpeg=await encode('image/jpeg',.92);
   if(webp&&jpeg)b=webp.size<=jpeg.size?webp:jpeg;
   else b=webp||jpeg;
   // Flat ink and white backgrounds can be smaller losslessly.
   const png=await encode('image/png');
   if(png&&(!b||png.size<=b.size))b=png;
   if(source.tagName==='IMG'&&original?.size&&(!b||original.size<=b.size))b=original;
 }else if(format==='jpg')b=await encode('image/jpeg',.92);
 else if(format==='compact'||format==='lossless'){
   b=await encode('image/webp',format==='lossless'?1:.92);
   if(format==='lossless'&&!await isLosslessWebP(b))b=null;
 }
 if(!b)b=await encode('image/png');
 if(!b)throw Error('无法导出当前画面');
 return b;
};

 // WebP quality=1 may be implemented as lossy by a browser. Accept only a VP8L image chunk.
 async function isLosslessWebP(blob){
   if(!blob||blob.type!=='image/webp')return false;
   for(let p=12;p+8<=blob.size;){
     const v=new DataView(await blob.slice(p,p+8).arrayBuffer());
     const tag=v.getUint32(0),size=v.getUint32(4,true);
     if(p+8+size>blob.size)return false;
     if(tag===0x5650384c)return true;
     if(tag===0x56503820)return false;
     p+=8+size+(size&1);
   }
   return false;
 }
