"""Public HTML and image reader. No Chrome profile, sign-in or alternate endpoints."""
import re, io, json, os, hashlib, base64, time, threading, warnings
from pathlib import PurePosixPath
from urllib.parse import urljoin, urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
from urllib.error import HTTPError, URLError
from email.utils import parsedate_to_datetime
from lxml import html
from PIL import Image, ImageOps
warnings.simplefilter('error',Image.DecompressionBombWarning)
Image.MAX_IMAGE_PIXELS = 36_000_000
SITE='https://18comic.vip'
CDNS=('18comic.vip','18comic.org','jmdanjonproxy.vip','jmdanjonproxy.xyz','jmapiproxy3.cc','jmapiproxy1.cc')
pool=threading.Semaphore(2)
class Denied(Exception):
    def __init__(self,msg,seconds=0,status=None):
        super().__init__(msg)
        self.seconds=seconds
        self.status=status
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args):return None

def allow(url,kind,number):
    u=urlsplit(url)
    if u.scheme!='https' or u.port not in (None,443) or u.username!=None or u.password!=None or not u.hostname:
        return False
    if kind=='page':
        return (any(u.hostname==x or u.hostname.endswith('.'+x) for x in CDNS)
                and bool(re.fullmatch(r'/media/photos/'+number+r'/[A-Za-z0-9_-]+\.(?i:jpg|jpeg|webp|png)',u.path)))
    return (kind in ('album','photo') and u.hostname=='18comic.vip'
            and re.fullmatch('/'+kind+'/'+number+r'(?:/[^/]*)?/?',u.path) is not None)

def wait_for(value):
    if not value:return 0
    try:return max(0,int(value) if value.isdecimal() else int(parsedate_to_datetime(value).timestamp()-time.time()+1))
    except Exception:return 0

def network(url,kind,number,gate):
    opener=build_opener(NoRedirect())
    for hop in range(3):
        if not allow(url,kind,number):raise ValueError('页面或图片地址不在许可范围')
        gate(kind)
        try:
            req=Request(url,headers={'User-Agent':'PJD-Local/2.0','Accept-Encoding':'identity'})
            try:resp=opener.open(req,timeout=25)
            except HTTPError as e:resp=e
            with resp:
                status=resp.getcode()
                retry=wait_for((resp.headers.get('Retry-After') or '').strip())
                challenge=resp.headers.get('cf-mitigated')=='challenge'
                if status in (401,403,429) or challenge or retry:
                    reason={401:'需要登录',403:'本地请求被拒绝',429:'请求过于频繁'}.get(status,'服务器要求稍后再试')
                    if challenge:reason='网站要求验证'
                    raise Denied(f'HTTP {status} · {reason}',retry,status)
                if status in (301,302,303,307,308):
                    new=urljoin(url,resp.headers.get('Location',''))
                    if not allow(new,kind,number) or new==url or kind=='page':
                        raise Denied(f'HTTP {status} · 跳转到非预期地址，已停止',status=status)
                    url=new
                    continue
                if status!=200:raise ValueError('网络响应 HTTP '+str(status))
                limit=32*1024*1024 if kind=='page' else 6*1024*1024
                data=resp.read(limit+1)
                if len(data)>limit:raise ValueError('响应过大，已停止')
                if not data:raise ValueError('网站响应为空')
                if kind=='page':
                    image=(data.startswith((b'\xff\xd8\xff',b'\x89PNG\r\n\x1a\n')) or
                           data.startswith(b'RIFF') and data[8:12]==b'WEBP')
                    if not image and (resp.headers.get_content_type()=='text/html' or data.lstrip().startswith(b'<')):
                        raise Denied('HTTP 200 · 图片地址返回网页，未收到图片',status=200)
                return data
        except (URLError,TimeoutError,ConnectionError) as e:
            raise ValueError('连接失败或超时，请检查网络后手动继续') from e
    raise ValueError('网页跳转过多')

def parse(data):
    text=data.decode('utf-8-sig','replace')
    if re.search(r'<title[^>]*>\s*(Just a moment|Attention Required|Access denied|Forbidden|请稍候|請稍候|安全验证|登[入录])|id=["\x27](challenge-running|challenge-form|cf-error-details)["\x27]',text,re.I):
        raise Denied('HTTP 200 · 网页需要验证或登录',status=200)
    if re.search(r'\bbase64DecodeUtf8\s*\(',text):
        for encoded in re.findall(r'base64DecodeUtf8\("([A-Za-z0-9+/=]+)"\)',text):
            try:text+='\n'+base64.b64decode(encoded,validate=True).decode('utf8')
            except (ValueError,UnicodeError):continue
    d=html.fromstring(text,parser=html.HTMLParser(no_network=True,recover=True))
    if d.xpath('//form[contains(@action,"login")]//input[@type="password"]') and not d.xpath('//*[@id="book-name" or starts-with(@id,"album_photo")] | //img[@data-page and (contains(@data-original,"/media/photos/") or contains(@data-src,"/media/photos/") or contains(@src,"/media/photos/"))]'):
        raise Denied('HTTP 200 · 页面要求登录，本地服务不读取浏览器凭据',status=200)
    return text,d
def textof(n):return ' '.join(n.text_content().split())
def first(d,x):
    nodes=d.xpath(x)
    return textof(nodes[0]) if nodes else ''
def album(data,number):
    _,d=parse(data)
    actual=re.search(r'JM\s*(\d+)',first(d,'//*[contains(concat(" ",normalize-space(@class)," ")," number ")]'),re.I)
    title=first(d,'//*[@id="book-name"]')
    if actual and actual[1]!=number:raise ValueError('作品编号不一致')
    if not actual and not title:raise ValueError('无法识别作品页，未下载')
    authors=list(dict.fromkeys(textof(n) for n in d.xpath('//*[@data-type="author"]//a | //a[contains(@href,"/author/")]') if textof(n)))
    chapters={}; links={}
    for n in d.xpath('//*[@data-album] | //a[contains(@href,"/photo/")]'):
        href=urlsplit(urljoin(SITE,n.get('href','')))
        match=re.fullmatch(r'/photo/(\d{1,15})(?:/.*)?',href.path) if href.hostname=='18comic.vip' else None
        cid=n.get('data-album') or (match and match[1])
        if not cid or not re.fullmatch('[0-9]{1,15}',cid):continue
        label=textof(n)
        order=re.search(r'第\s*(\d+(?:\.\d+)?)\s*[话話章节回卷集]',label)
        if match:links[match[1]]=True
        if order or any({'episode','episode-list','series'}&set(q.get('class','').split()) for q in n.iterancestors()):
            clean=re.sub(r'\s*\d{4}[-/]\d{1,2}[-/]\d{1,2}.*$','',label).strip()
            chapters.setdefault(cid,dict(id=cid,label=clean[:100],order=float(order[1]) if order else len(chapters)+1))
    if not chapters:
        if len(links)!=1:raise ValueError('未找到明确的阅读链接或完整章节目录')
        cid=next(iter(links))
        chapters[cid]=dict(id=cid,label='第01话',order=1)
    count=re.search(r'(\d+)',first(d,'//*[contains(@class,"pagecount")]').replace(',','').replace('，',''))
    return dict(title=title[:200],author=('、'.join(authors) or first(d,'//*[@data-type="author"]'))[:100],
                expected=int(count[1]) if count else 0,chapters=sorted(chapters.values(),key=lambda v:v['order']))

def photo(data,cid):
    text,d=parse(data)
    for x in d.xpath('//meta[@property="og:url"]/@content'):
        m=re.search(r'/photo/(\d+)',x)
        if m and m[1]!=cid:raise ValueError('阅读页编号不一致')
    cutoff=re.search(r'\bscramble_id\s*=\s*["\x27]?(\d+)',text)
    arr=re.search(r'\bpage_arr\s*=\s*(\[[^\];]*\])',text)
    names=json.loads(arr[1]) if arr else []
    if not isinstance(names,list) or not all(isinstance(n,str) for n in names):raise ValueError('页码格式未知')
    explicit={};byname={};bases=[]
    for n in d.xpath('//img[starts-with(@id,"album_photo") or @data-page or contains(@src,"/media/albums/blank")]'):
        for key in ('data-original','data-src','src'):
            url=urljoin(SITE,n.get(key,''))
            if '/media/albums/blank' in url:
                bases.append(urljoin(url,'/media/photos/'+cid+'/'))
            if not allow(url,'page',cid):continue
            path=urlsplit(url).path
            byname[PurePosixPath(path).name]=url
            bases.insert(0,urljoin(url,'.'))
            num=n.get('data-page') or n.get('id','').split('_')[-1]
            if num.isdecimal():explicit[int(num)]=url
            break
    if names:
        if not bases or len(set(names))!=len(names):raise ValueError('章节图片清单不完整')
        urls=[byname.get(n) or urljoin(bases[0],n) for n in names]
    elif explicit and min(explicit) in (0,1) and max(explicit)-min(explicit)+1==len(explicit):
        urls=[explicit[i] for i in sorted(explicit)]
    else:raise ValueError('无法识别连续页码或图片来源')
    if len(urls)>4000 or not all(allow(u,'page',cid) for u in urls) or len({urlsplit(u).path for u in urls})!=len(urls):
        raise ValueError('图片格式、地址或页序不符合要求')
    if not cutoff and (int(cid)>=220980 or 'scramble-page' in text):raise ValueError('阅读页缺少图片布局信息，避免保存错页')
    return urls,int(cutoff[1]) if cutoff else int(cid)+1

def arrange(image,cid,name,cutoff):
    # Site image layout: horizontal bands in reverse order. The first band includes the remainder.
    n=int(cid)
    if n<cutoff:return image
    if n<268850:bands=10
    else:
        tag=hashlib.md5((cid+name).encode(),usedforsecurity=False).hexdigest()[-1]
        bands=2*(1+ord(tag)%(10 if n<421926 else 8))
    w,h=image.size
    q,rem=divmod(h,bands)
    target=Image.new(image.mode,image.size)
    y=0
    for i in range(bands):
        height=q+(rem if not i else 0)
        target.paste(image.crop((0,h-y-height,w,h-y)),(0,y))
        y+=height
    return target

def encode(raw,cid,url,cutoff,fmt):
    with pool,Image.open(io.BytesIO(raw)) as source:
        if source.format not in ('JPEG','WEBP','PNG') or getattr(source,'is_animated',False) or min(source.size)<41:
            raise ValueError('图片格式或尺寸异常')
        img=source.convert('RGBA' if 'A' in source.getbands() or 'transparency' in source.info else 'RGB')
        img=arrange(img,cid,PurePosixPath(urlsplit(url).path).stem,cutoff)
        choices=[]
        def add(ext,mode,**params):
            buf=io.BytesIO();target=img
            if mode=='JPEG' and img.mode=='RGBA':
                target=Image.new('RGB',img.size,'white');target.paste(img,mask=img.getchannel('A'))
            target.save(buf,mode,**params)
            choices.append((buf.getvalue(),ext))
        if fmt=='png':add('png','PNG')
        elif fmt=='jpg':add('jpg','JPEG',quality=92)
        elif fmt=='lossless':add('webp','WEBP',lossless=True)
        elif fmt=='compact':add('webp','WEBP',quality=92)
        else:
            if int(cid)<cutoff:choices.append((raw,{'JPEG':'jpg','PNG':'png','WEBP':'webp'}[source.format]))
            add('webp','WEBP',quality=88)
            if img.mode=='RGB':add('jpg','JPEG',quality=92)
            add('png','PNG')
        return min(choices,key=lambda a:len(a[0]))

