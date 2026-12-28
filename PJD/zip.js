
/* Stream already compressed image entries to a FileSystemWritableFileStream (ZIP32). */
globalThis.ZipWriter=class{
 constructor(file){
   this.file=file;this.pos=0;this.entries=[];
   this.crcs=Uint32Array.from({length:256},(_,c)=>{for(let i=0;i<8;i++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
 }
 header(...fields){
   const out=new Uint8Array(fields.reduce((n,f)=>n+(Array.isArray(f)?4:2),0)),v=new DataView(out.buffer);
   let i=0;for(const f of fields){if(Array.isArray(f)){v.setUint32(i,f[0],true);i+=4}else{v.setUint16(i,f,true);i+=2}}
   return out;
 }
 async send(data){if(this.pos+data.length>=0xffffffff)throw Error('单本 ZIP 超过 4 GiB，已停止');await this.file.write(data);this.pos+=data.length}
 async add(path,data){
   if(this.entries.length>=65534)throw Error('单本页数超出 ZIP32 限制');
   const n=new TextEncoder().encode(path),d=new Date(),pos=this.pos;
   let c=-1;for(let j=0;j<data.length;j++)c=this.crcs[(c^data[j])&255]^(c>>>8);
   const meta=[20,2048,0,(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate(),[~c],[data.length],[data.length],n.length,0];
   await this.send(this.header([0x04034b50],...meta));await this.send(n);await this.send(data);
   this.entries.push([this.header([0x02014b50],20,...meta,0,0,0,[0],[pos]),n]);
 }
 async finish(){
   const p=this.pos,l=this.entries.length;if(!l)throw Error('不能写入空压缩包');
   for(const [h,n] of this.entries){await this.send(h);await this.send(n)}
   await this.send(this.header([0x06054b50],0,0,l,l,[this.pos-p],[p],0));
   await this.file.close();
 }
}

