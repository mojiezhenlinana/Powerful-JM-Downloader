from pathlib import Path
import io,sys,time,tempfile,json,socket,unittest
from email.message import Message
from unittest.mock import patch
def offline(*a,**kw):raise AssertionError('Real network prohibited')
socket.socket.connect=offline
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root.parent/'PJD-Service'))
import jobs,jm_pages
class Response(io.BytesIO):
    def __init__(self,status,data,headers):
        super().__init__(data);self.status=status;self.headers=Message()
        for k,v in headers.items():self.headers[k]=str(v)
    def getcode(self):return self.status

class Offline(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(dir=root)
        self.addCleanup(self.temp.cleanup)
        self.dir=Path(self.temp.name)/'data'
        self.q=jobs.Queue(self.dir)
    def run_error(self,status,headers={},body=b'Rejected',stage='album'):
        album=b'<div id="book-name">A</div><a href="/photo/17">read</a>'
        photo=b'<script>var page_arr=["1.png"];</script><img id="album_photo_0" data-original="https://images.18comic.vip/media/photos/17/1.png">'
        replies=[Response(200,x,{}) for x in [album,photo][:{'album':0,'photo':1,'page':2}[stage]]]+[Response(status,body,headers)]
        with patch.object(jm_pages,'build_opener') as opener:
            opener.return_value.open.side_effect=replies
            self.q.command(dict(op='submit',items=[{'id':'17'}],opt=dict(format='smart',layout='flat',rule='{id}',gentle=False)))
            self.q.thread.join(5)
            self.assertFalse(self.q.running)
            self.assertEqual(len(replies),opener.return_value.open.call_count)
        r=self.q.view()
        self.assertEqual(r['jobs'][0]['status'],'error')
        return r
    def test_no_5min_for_403(self):
        r=self.run_error(403)
        self.assertEqual(r['until'],0)
        self.assertIn('HTTP 403',r['jobs'][0]['note'])
        self.assertIn('作品目录',r['jobs'][0]['note'])
        self.assertTrue(r['lastFailure']['access'])
    def test_401(self):
        self.assertEqual(self.run_error(401)['until'],0)
    def test_redirect(self):
        r=self.run_error(302,{'Location':'/login'})
        self.assertEqual(r['until'],0)
        self.assertIn('302',r['jobs'][0]['note'])
    def test_wrong_image_type(self):
        r=self.run_error(200,{'Content-Type':'text/html'},b'<html>not an image</html>','page')
        self.assertEqual(r['until'],0)
        self.assertIn('第 1/1 页',r['jobs'][0]['note'])
        self.assertNotIn('403',r['jobs'][0]['note'])
    def test_explicit_wait_not_rounded_up_to_5min(self):
        t=time.time()*1000
        r=self.run_error(403,{'Retry-After':'17'},stage='photo')
        self.assertTrue(16500<r['until']-t<19000)
        self.assertIn('Retry-After',r['waitReason'])
        self.assertIn('章节',r['jobs'][0]['note'])
    def test_rate_limit_fallback_and_clear(self):
        t=time.time()*1000
        r=self.run_error(429)
        self.assertTrue(299500<r['until']-t<302000)
        self.q.command(dict(op='clear'))
        q=jobs.Queue(self.dir)
        self.assertEqual(q.view()['jobs'],[])
        self.assertIn('429',q.view()['lastFailure']['reason'])
        self.assertIn('PJD',q.view()['waitReason'])
        self.assertEqual(q.view()['until'],r['until'])
        with self.assertRaises(ValueError):q.command(dict(op='resume'))
    def test_browser_hold_separate(self):
        r=self.q.command(dict(op='block',until=int(time.time()*1000+10000)))
        self.assertIn('浏览器',r['waitReason'])
    def test_explicit_longer_wait(self):
        t=time.time()*1000
        r=self.run_error(429,{'Retry-After':'450'})
        self.assertTrue(449500<r['until']-t<452000)
    def test_form_on_reader_is_not_a_login_wall(self):
        page=b'<form action="/login"><input type="password"></form><script>var page_arr=["1.png"];</script><img data-page="1" data-original="https://images.18comic.vip/media/photos/17/1.png">'
        self.assertEqual(len(jm_pages.photo(page,'17')[0]),1)
    def test_no_silent_access_to_login_pages(self):
        r=self.run_error(200,body=b'<form action="/login"><input type="password"></form>')
        self.assertIn('登录',r['jobs'][0]['note'])
        self.assertEqual(r['until'],0)
    def test_image_mislabeled_html(self):
        body=io.BytesIO();jm_pages.Image.new('RGB',(60,65)).save(body,'PNG')
        with patch.object(jm_pages,'build_opener') as opener:
            opener.return_value.open.return_value=Response(200,body.getvalue(),{'Content-Type':'text/html'})
            self.assertEqual(jm_pages.network('https://images.18comic.vip/media/photos/17/1.png','page','17',lambda *a:None),body.getvalue())
if __name__=='__main__':unittest.main(verbosity=2)
