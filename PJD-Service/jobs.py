"""PJD local queue. Scheduling, checkpoint files and ZIP writes are independent of Chrome."""
import json, hashlib, os, re, threading, time, traceback, uuid, zipfile, unicodedata, shutil
from pathlib import Path
from urllib.parse import urlsplit
from concurrent.futures import ThreadPoolExecutor
from jm_pages import allow,SITE,network,album,photo,encode,Denied
clock=time.time
class Stopped(Exception):pass
def atomic(path,data):
    tmp=path.with_name(path.name+'.new')
    with tmp.open('wb') as f:
        f.write(data);f.flush();os.fsync(f.fileno())
    os.replace(tmp,path)
def dump(path,obj):
    atomic(path,json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode())
def clean(text,length=105):
    text=unicodedata.normalize('NFC',' '.join(str(text).split()))
    value=re.sub(r'[\\/:*?"<>|\x00-\x1f\u202a-\u202e\u2066-\u2069]','_',text)[:length].strip(' .') or '_'
    return '_'+value if re.match(r'^(con|prn|aux|nul|com\d|lpt\d)(\.|$)',value,re.I) else value
def fields(j):
    raw=' '.join((j.get('title') or '').split()) or '无标题'
    title=raw
    author=' '.join((j.get('author') or '').split())
    circle=group=event=language=series=''
    tags=[]
    def norm(s):return unicodedata.normalize('NFKC',s.strip()).lower()
    def classify(s):
        nonlocal group,language,event
        if re.search(r'(?:[漢汉]化|翻[譯译]|掃圖|扫图|嵌字|字幕|翻[訳譯译])(?:組|组|社|團|团|部|班|工作室)|[漢汉]化$|scanlations?$',s,re.I) and not re.match(r'^(?:中国|中國|中文|中国語|中國語|簡體|简体|繁體|繁体)',s):
            group=(group+'、' if group else '')+s
        elif re.fullmatch(r'(?:chinese|english|japanese|korean|中文|中国|中國|汉语|漢語|简体|簡體|繁体|繁體|日文|日語|日语|韓文|韩文|英文|英語|英语)(?:語|语|中文|版|翻訳|翻译|翻譯|汉化|漢化|修正版|\s)*',s,re.I):
            language=(language+'、' if language else '')+s
        elif re.fullmatch(r'(?:C\s*\d{2,4}|COMIC1.*|COMITIA.*|コミケ.*|例大祭.*|(?:Fancy Frontier|FF)\s*\d+)',s,re.I):event=s
        else:return False
        return True
    while True:
        m=re.match(r'^\s*\\?(?:[\[【［]([^\]】］]+)[\]】］]|[（(]([^()（）]+)[）)])\s*',title)
        if not m or not title[m.end():].strip():break
        s=(m[1] or m[2]).strip()
        if not classify(s):
            if m[2]:break
            pair=re.fullmatch(r'(.+?)\s*[（(]([^()（）]+)[）)]',s)
            if pair:circle,author=pair[1].strip(),pair[2].strip()
            elif norm(s) in (norm(author),norm(circle)):pass
            elif re.fullmatch(r'DL版|Digital|カラー|全彩|无修正|無修正|修正版|新装版|重置版|無碼|无码',s,re.I):tags.append(s)
            elif not author or author=='未知作者':author=s
            else:tags.append(s)
        title=title[m.end():].strip()
    while True:
        m=re.search(r'\s*\\?(?:[\[【［]([^\[【［\]】］]+)[\]】］]|[（(]([^()（）]+)[）)])\s*$',title)
        if not m or not title[:m.start()].strip():break
        s=(m[1] or m[2]).strip()
        if not classify(s):
            if m[1]:tags.append(s)
            elif series or re.match(r'^(?:第?\s*\d+|[上中下前後后続续](?:編|篇|卷|集|部|章)|完結|完结|修正版|ver\.|vol\.|part\s*\d)',s,re.I):break
            else:series=s
        title=title[:m.start()].strip()
    return dict(id='JM'+j['id'],number=j['id'],title=title or raw,author=author or '未知作者',index=str(j['index']).zfill(3),date=j['date'],
                group=group,circle=circle,language=language,series=series,event=event,raw=raw,tags='、'.join(tags))
def names(j):
    o=j['opt'];info=fields(j)
    rule=re.sub(r'(?i)\.zip$','',o['rule'].strip())
    rule=re.sub(r'\[\s*\{(\w+)\}\s*\]|【\s*\{(\w+)\}\s*】|\(\s*\{(\w+)\}\s*\)|（\s*\{(\w+)\}\s*）',lambda m:m[0] if info[next(filter(None,m.groups()))] else '',rule)
    value=re.sub(r'\{(\w+)\}',lambda m:info[m[1]],rule).strip() or info['id']
    base=clean(value,80 if o['layout']=='book' else 105)
    return (clean(info['author'],50) if o['layout']=='author' else base if o['layout']=='book' else ''),base



class Queue:
    def __init__(self,home,fetch=network):
        self.plan=None;self.catalog=None;self.metrics={}
        self.home=Path(home)
        self.home.mkdir(parents=True,exist_ok=True)
        self.file=self.home/'queue.json'
        self.lock=threading.RLock();self.throttle=threading.Lock()
        self.fetch=fetch;self.last={};self.running=False;self.cancel=threading.Event()
        self.state=json.loads(self.file.read_text('utf8')) if self.file.exists() else {
            'jobs':[], 'dest':str(self.home.parent/'Downloads'), 'until':0,'message':'服务就绪','history':{}}
        self.state.setdefault('autoExit',False)
        self.state.setdefault('lastFailure',None)
        self.state.setdefault('waitReason','旧版保留的等待，原始原因已清除' if self.state['until'] else '')
        if self.state['until']<=clock()*1000:self.state.update(until=0,waitReason='')
        self.exit_at=None  # Only a newly completed batch can arm automatic exit.
        for j in self.state['jobs']:
            if j['status'] in ('active','wait'):
                j.update(status='paused',note='服务曾退出，点击继续以核对断点')
                self.state['message']='上次中断，已保留下载进度'
        self.save()
    def save(self):
        with self.lock:dump(self.file,self.state)
    def view(self):
        with self.lock:
            jobs=self.state['jobs']
            return dict(version='2.0.10',running=self.running,stopping=self.cancel.is_set(),autoExit=self.state['autoExit'],closing=self.exit_at is not None,dest=self.state['dest'],until=self.state['until'],message=self.state['message'],
                waitReason=self.state['waitReason'],lastFailure=self.state['lastFailure'],
                jobs=[self.row(j) for j in jobs])
    def row(self,j):
        result={k:j[k] for k in ('id','title','author','status','note','count','total','bytes','path','time') if k in j}
        if j['status']=='active' and j['id'] in self.metrics:
            count,elapsed,last=self.metrics[j['id']]
            result.update(newPages=count,elapsed=round(elapsed*1000),sincePage=round((time.monotonic()-last)*1000))
        return result
    def note(self,j,s,**kw):
        with self.lock:j.update(note=s,**kw)
    def submit(self,items,opt,known):
        if not isinstance(items,list) or not 1<=len(items)<=500:raise ValueError('一次请提交 1–500 部作品')
        rule=opt.get('rule','').strip()
        if not rule or len(rule)>160 or re.search('[{}]',re.sub(r'\{(?:id|number|author|title|raw|circle|event|group|language|series|tags|index|date)\}','',rule)):
            raise ValueError('文件名模板无效')
        if opt.get('format') not in ('jpg','png','lossless','smart','compact') or opt.get('layout') not in ('book','author','flat'):raise ValueError('下载设置无效')
        waits={k:max(0,min(int(opt.get('waits',{}).get(k,0)),2147483647)) for k in ('album','reader','page')}
        gentle=opt.get('gentle',True)
        options=dict(rule=rule,format=opt['format'],layout=opt['layout'],waits=waits,
                     threads=1 if gentle else max(1,min(int(opt.get('threads',1)),10)),gentle=gentle)
        jobs=[];seen=set()
        for i,x in enumerate(items):
            number=x['id']
            if not isinstance(number,str) or not re.fullmatch('[0-9]{1,15}',number):raise ValueError('JM 编号无效')
            if number in seen:continue
            seen.add(number)
            hist=self.state['history'].get(number)
            if opt.get('skip',True) and (number in known or hist and Path(hist).is_file()):continue
            jobs.append(dict(id=number,title=str(x.get('title',''))[:180],author=str(x.get('author',''))[:80],date=time.strftime('%Y-%m-%d'),
                    index=i+1,count=0,total=0,bytes=0,opt=options,status='wait',note='等待下载',dest=self.state['dest']))
        if not jobs:raise ValueError('所选作品均有下载记录，未重复下载')
        # A new selection never replaces an unfinished batch.
        if any(j['status']!='ok' for j in self.state['jobs']):raise ValueError('请先继续未完成任务，或移除未完成任务后再提交')
        return jobs
    def finish_exit(self):
        with self.lock:
            if self.exit_at is None or time.monotonic()<self.exit_at:return False
            self.exit_at=None
            jobs=self.state['jobs']
            if (self.running or not self.state['autoExit'] or self.cancel.is_set()
                or not jobs or not all(j['status']=='ok' for j in jobs)):return False
            try:
                # Keep a read-only final result for a manager whose last poll was mid-download.
                dump(self.home/'finished.json',dict(self.view(),autoExited=True))
            except OSError:
                self.state['message']='完成记录写入失败，已保留服务，请检查磁盘空间'
                return False
            return True
    def hold_until(self,until,reason):
        # Concurrent failures must never shorten or relabel a longer active hold.
        if until>self.state['until']:
            self.state.update(until=until,waitReason=reason)
    def failed(self,j,why,access=False):
        reason=j['note']+' · '+why
        self.note(j,reason,status='error')
        if access or not self.state['lastFailure']:
            self.state['lastFailure']=dict(reason=reason,access=access,at=int(clock()*1000))
    def expire_plan(self):
        with self.lock:
            if self.plan and time.monotonic()>self.plan['expires']:self.plan=None
    def new_plan(self,m):
        if m['mode']=='submit':
            batch=self.submit(m['items'],m['opt'],m.get('known',[]))
        elif m['mode']=='resume':batch=self.state['jobs']
        else:raise ValueError('未知的清单模式')
        ids=[j['id'] for j in batch if j['status']!='ok']
        if not ids:raise ValueError('没有需要读取的作品')
        self.exit_at=None
        self.plan=dict(key=uuid.uuid4().hex,batch=batch,ids=ids,books={},expires=time.monotonic()+900,size=0)
        return dict(key=self.plan['key'],ids=ids,gentle=batch[0]['opt']['gentle'])
    def add_chapter(self,p,m):
        num=m['id'];cid=m['cid'];urls=m['urls']
        if num not in p['ids'] or not re.fullmatch('[0-9]{1,15}',cid):raise ValueError('清单编号不一致')
        if any(type(m[k])!=int or m[k]<0 for k in ['index','parts','expected','cutoff']) or not 1<=m['index']<=m['parts']<=5000:
            raise ValueError('章节数量异常')
        if not isinstance(urls,list) or not 1<=len(urls)<=4000:raise ValueError('清单页数异常')
        paths=set()
        for u in urls:
            if not isinstance(u,str) or len(u)>512 or not allow(u,'page',cid):
                raise ValueError('图片地址不在授权范围')
            parsed=urlsplit(u)
            if parsed.fragment or parsed.path in paths or (parsed.query and not re.fullmatch('v=[0-9]{1,20}',parsed.query)):
                raise ValueError('清单有重复页面或不支持的图片参数')
            paths.add(parsed.path)
        size=sum(len(u) for u in urls)
        if p['size']+size>48000000:raise ValueError('清单过大，请分批提交')
        b=p['books'].get(num)
        if b is None:
            b=dict(title=str(m['title'])[:200],author=str(m['author'])[:100],expected=m['expected'],parts=m['parts'],chapters=[])
        if (m['parts']!=b['parts'] or m['index']!=len(b['chapters'])+1 or
            any(c['id']==cid for c in b['chapters'])):raise ValueError('章节发生重复或缺失')
        b['chapters'].append(dict(id=cid,label=str(m['label'])[:100],pages=urls,cutoff=m['cutoff']))
        p['books'][num]=b;p['size']+=size;p['expires']=time.monotonic()+900
        return dict(accepted=True)
    def commit_plan(self,p):
        for num in p['ids']:
            b=p['books'].get(num)
            if not b or len(b['chapters'])!=b['parts']:raise ValueError('章节清单未准备完整')
            if b['expected'] and sum(len(c['pages']) for c in b['chapters'])!=b['expected']:
                raise ValueError('清单与作品标注页数不符')
        self.state['jobs']=p['batch']
        self.catalog=p['books']
        self.plan=None


    def command(self,m):
        op=m['op']
        with self.lock:
            if op=='status':return self.view()
            if op=='autoExit':
                if type(m.get('enabled')) is not bool:raise ValueError('自动退出设置无效')
                previous=self.state['autoExit']
                self.state['autoExit']=m['enabled']
                try:self.save()
                except OSError:
                    self.state['autoExit']=previous
                    raise ValueError('无法保存自动退出设置，请检查磁盘与目录权限')
                if not m['enabled']:self.exit_at=None
                return self.view()
            if op in ('pause','block'):
                self.plan=None
                self.exit_at=None
                if self.running:self.cancel.set();self.state['message']='正在暂停，保留已写入的页面'
                if op=='block':
                    self.hold_until(int(m.get('until',0)),'浏览器端保护暂停')
                    self.state['message']='插件保护暂停，等待手动继续'
                self.save();return self.view()
            if self.running:raise ValueError('已有本地任务运行中')
            self.expire_plan()
            if op in ('catalog','commit','cancelPlan'):
                if not self.plan or self.plan['key']!=m.get('key'):raise ValueError('清单已取消或过期，请重新准备')
                if op=='cancelPlan':
                    self.plan=None
                    return dict(cancelled=True)
                if op=='catalog':return self.add_chapter(self.plan,m)
            if op in ('folder','clear'):self.plan=None
            if op=='folder':
                target=Path(m['path'])
                if (not target.is_absolute() or str(target).startswith('\\\\') or not target.is_dir()
                    or not re.fullmatch('[A-Za-z]:',target.drive)):raise ValueError('请用目录选择器选择本机文件夹')
                self.state['dest']=str(target.resolve());self.save();return self.view()
            if op=='clear':
                self.exit_at=None
                for j in self.state['jobs']:self.purge(j)
                self.state['jobs']=[];self.state['message']='已清理本批断点，保留所有成品';self.save()
                return self.view()
            if op not in ('submit','resume','plan','commit'):raise ValueError('未知操作')
            if self.state['until']>clock()*1000:raise ValueError(self.state['waitReason']+'，等待尚未结束')
            if op=='plan':return self.new_plan(m)
            if op=='commit':self.commit_plan(self.plan)
            else:
                self.plan=None;self.catalog=None
                if op=='submit':self.state['jobs']=self.submit(m['items'],m['opt'],m.get('known',[]))
            jobs=[j for j in self.state['jobs'] if j['status']!='ok']
            if not jobs:raise ValueError('没有未完成任务')
            self.metrics={}
            for j in jobs:
                j.update(status='wait',note='等待核对断点')
                if self.catalog is not None:j['total']=sum(len(c['pages']) for c in self.catalog[j['id']]['chapters'])
            self.state.update(message='后台下载中，可关闭 Chrome',until=0,waitReason='',lastFailure=None)
            self.exit_at=None
            self.cancel.clear();self.save();self.running=True
            self.thread=threading.Thread(target=self.run,args=(jobs,),daemon=False);self.thread.start()
            return self.view()
    def check(self):
        if self.cancel.is_set():raise Stopped()
    def get(self,url,kind,num,o):
        def gate(kind):
            key='reader' if kind=='photo' else kind
            gap=max(o['waits'][key],{'reader':700,'album':1500,'page':350}[key] if o['gentle'] else 0)/1000
            with self.throttle:
                self.check()
                t=self.last.get(key,0)+gap-time.monotonic()
                if t>0:self.cancel.wait(t)
                self.check();self.last[key]=time.monotonic()
        self.check()
        return self.fetch(url,kind,num,gate)
    def run(self,jobs):
        try:
            with ThreadPoolExecutor(max_workers=jobs[0]['opt']['threads']) as p:
                for _ in p.map(self.one,jobs):pass
        except Exception:
            self.cancel.set()
            with self.lock:self.state['message']='服务异常停止，已保留有效断点，请检查目录权限与可用空间'
        finally:
            with self.lock:
                for j in jobs:
                    if j['status'] in ('wait','active'):j.update(status='paused',note='已暂停 · 继续时核对已保存页')
                if not self.cancel.is_set():self.state['message']='本批已结束，可查看结果'
                elif self.state['message'].startswith('正在暂停'):self.state['message']='已暂停，点击继续可从断点恢复'
                self.running=False;self.catalog=None
                try:self.save()
                except OSError:
                    self.state['message']='任务状态保存失败，请检查磁盘空间'
                else:
                    if (self.state['autoExit'] and not self.cancel.is_set() and self.state['jobs']
                        and all(j['status']=='ok' for j in self.state['jobs'])):
                        self.exit_at=time.monotonic()+3
    def one(self,j):
        try:
            self.check()
            self.note(j,'核对 Chrome 清单' if self.catalog is not None else '读取作品目录',status='active',count=0)
            self.download(j)
        except Stopped:pass
        except Denied as e:
            with self.lock:
                self.cancel.set()
                self.failed(j,str(e),access=e.status not in (429,503))
                if e.seconds>0:
                    self.hold_until(int((clock()+e.seconds)*1000),'服务器指定的等待时间（Retry-After）')
                elif e.status==429:
                    self.hold_until(int((clock()+300)*1000),'HTTP 429 未指定时长，PJD 限流保护 5 分钟')
                self.state['message']='本地批次已停止，断点已保留，不自动重试'
        except Exception as e:
            with self.lock:
                msg=(str(e) if isinstance(e,ValueError) else '文件或图片处理失败，请检查源文件、磁盘空间和目录权限')[:155]
                self.failed(j,msg)
                if j['opt']['gentle']:self.cancel.set();self.state['message']=msg
        finally:self.save()
    def cache(self,j):
        if not re.fullmatch('[0-9]{1,15}',j['id']):raise ValueError('作品编号无效')
        path=self.home/'pages'/j['id']
        if path.resolve()!=self.home.resolve()/'pages'/j['id']:raise ValueError('断点目录异常')
        return path
    def purge(self,j):
        base=self.cache(j)
        if not base.exists():return
        for p in base.iterdir():
            if re.fullmatch(r'[a-f0-9]{64}\.page(?:\.new)?',p.name) and p.is_file():p.unlink(missing_ok=True)
        try:base.rmdir()
        except OSError:pass
    @staticmethod
    def unpack(p):
        data=p.read_bytes()
        if len(data)<38 or hashlib.sha256(data[32:]).digest()!=data[:32]:raise ValueError('断点文件损坏')
        ext=data[32:36].decode('ascii').strip()
        if ext not in ('jpg','png','webp'):raise ValueError('格式不符')
        return ext,data[36:]
    def download(self,j):
        num=j['id'];o=j['opt']
        meta=self.catalog[num] if self.catalog is not None else album(self.get(SITE+'/album/'+num,'album',num,o),num)
        chapters=meta['chapters'];expected=meta['expected']
        total=sum(len(c['pages']) for c in chapters) if self.catalog is not None else expected
        fresh=0;elapsed=0
        self.note(j,'核对已保存页',title=meta['title'] or j['title'],author=meta['author'] or j['author'],total=total,count=0,bytes=0)
        cache=self.cache(j);cache.mkdir(parents=True,exist_ok=True)
        dest=Path(j['dest']);dest.mkdir(parents=True,exist_ok=True)
        folder,base=names(j)
        target=dest/folder
        if target.resolve().parent!=dest.resolve() and folder:raise ValueError('目标子目录异常')
        target.mkdir(exist_ok=True)
        entries=[]
        for ci,chapter in enumerate(chapters,1):
            cid=chapter['id']
            self.note(j,f'读取章节 {ci}/{len(chapters)}')
            if self.catalog is not None:
                pages,cutoff=chapter['pages'],chapter['cutoff']
            else:pages,cutoff=photo(self.get(SITE+'/photo/'+cid,'photo',cid,o),cid)
            if len(chapters)==1:
                if expected and len(pages)!=expected:raise ValueError('阅读页与作品标注的总页数不一致')
                self.note(j,'核对页数',total=len(pages))
            elif ci==len(chapters) and not total:self.note(j,'核对页数',total=len(entries)+len(pages))
            prefix='' if len(chapters)==1 else f"{ci:03} {clean(chapter['label'] or '第'+str(ci)+'话',65)}/"
            for i,url in enumerate(pages,1):
                self.check()
                k=[num,cid,i,urlsplit(url).path,cutoff,o['format'],'v1']
                p=cache/(hashlib.sha256(json.dumps(k).encode()).hexdigest()+'.page')
                stage=f'章节 {ci}/{len(chapters)} · 第 {i}/{len(pages)} 页'
                self.note(j,stage)
                try:ext,buf=self.unpack(p)
                except (OSError,ValueError):
                    started=time.monotonic()
                    raw=self.get(url,'page',cid,o)
                    buf,ext=encode(raw,cid,url,cutoff,o['format'])
                    blob=ext.ljust(4).encode()+buf
                    atomic(p,hashlib.sha256(blob).digest()+blob)
                    fresh+=1;elapsed+=time.monotonic()-started
                    with self.lock:self.metrics[num]=(fresh,elapsed,time.monotonic())
                    del raw,blob
                entries.append((p,prefix+f'{i:05}.{ext}'))
                self.note(j,stage+' · 已保存',bytes=j['bytes']+len(buf),count=len(entries))
                del buf
                if len(entries)%5==0:self.save()
        if not entries or expected and len(entries)!=expected:raise ValueError('总页数不符，未发布 ZIP')
        self.note(j,'校验并写入 ZIP',total=len(entries))
        temp=target/('.pjd-'+uuid.uuid4().hex+'.tmp')
        try:
            with zipfile.ZipFile(temp,'x',zipfile.ZIP_STORED,allowZip64=True) as z:
                for p,name in entries:
                    self.check()
                    z.writestr(name,self.unpack(p)[1])
            with zipfile.ZipFile(temp) as z:
                if len(z.infolist())!=len(entries) or z.testzip():raise ValueError('ZIP 完整性检查失败')
            self.check()
            with self.lock:
                for i in range(10000):
                    path=target/(base+(f' ({i})' if i else '')+'.zip')
                    if path.exists():continue
                    try:temp.rename(path);break
                    except FileExistsError:continue
                else:raise ValueError('同名文件太多')
                self.note(j,str(path),path=str(path),time=int(clock()*1000),bytes=path.stat().st_size,status='ok')
                self.state['history'][num]=str(path);self.save()
            try:self.purge(j)
            except OSError:pass
        finally:temp.unlink(missing_ok=True)

