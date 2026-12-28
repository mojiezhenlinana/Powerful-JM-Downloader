import sys,io,unittest,json,socket,tempfile,zipfile
from pathlib import Path
from PIL import Image
from unittest.mock import patch
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root.parent/'PJD-Service'))
from jobs import Queue
def deny(*args):raise AssertionError('Network prohibited')
socket.socket.connect=deny
class Tests(unittest.TestCase):
    def setUp(self):
        t=tempfile.TemporaryDirectory(dir=root)
        self.addCleanup(t.cleanup)
        self.dest=Path(t.name)/'data'
        self.calls=[]
        self.q=Queue(self.dest,self.fetch)
        self.spec=dict(op='plan',mode='submit',items=[dict(id='91',title='Old')],opt=dict(gentle=False,rule='{id}',layout='flat',format='png',skip=True))
    def fetch(self,url,kind,num,gate):
        gate(kind);self.calls.append((kind,url))
        assert kind=='page',kind
        b=io.BytesIO();Image.new('RGB',(51,61)).save(b,'PNG');return b.getvalue()
    def part(self,key,cid='91',n=1,total=1):
        return dict(op='catalog',key=key,id='91',cid=cid,title='Fixture',author='A',label='chapter',expected=total,parts=total,index=n,cutoff=999999,
            urls=['https://images.18comic.vip/media/photos/'+cid+'/1.png?v=33'])
    def finish(self,key):
        self.q.command(dict(op='commit',key=key))
        self.q.thread.join(5)
        self.assertFalse(self.q.running)
        self.assertIsNone(self.q.catalog)
        self.assertNotIn('https://',(self.dest/'queue.json').read_text('utf8'))
        return self.q.view()['jobs'][0]
    def test_two_chapters_no_direct_metadata_requests(self):
        p=self.q.command(self.spec);k=p['key']
        self.assertEqual(p['ids'],['91'])
        self.q.command(self.part(k,'93',1,2))
        with self.assertRaises(ValueError):self.q.command(dict(op='commit',key=k))
        self.assertEqual(self.calls,[])
        self.q.command(self.part(k,'94',2,2))
        j=self.finish(k)
        self.assertEqual(j['status'],'ok',j)
        with zipfile.ZipFile(j['path']) as z:self.assertEqual(len(z.namelist()),2)
        self.assertEqual(len(self.calls),2)
        with self.assertRaises(ValueError):self.q.command(self.spec)
    def test_refuse_unsafe_or_wrong_links(self):
        k=self.q.command(self.spec)['key']
        for url in ('http://18comic.vip/media/photos/91/1.png','https://bad.test/media/photos/91/1.png','https://18comic.vip/media/photos/92/1.png','https://18comic.vip/media/photos/91/1.png?token=x'):
            with self.assertRaises(ValueError):self.q.command(dict(self.part(k),urls=[url]))
        with self.assertRaises(ValueError):self.q.command(dict(self.part(k),id='100'))
        self.q.command(dict(op='cancelPlan',key=k))
        with self.assertRaises(ValueError):self.q.command(dict(op='commit',key=k))
        self.assertFalse(self.q.view()['jobs']);self.assertFalse(self.calls)
    def test_existing_queue_resume_and_cancel(self):
        self.q.fetch=lambda *a:(_ for _ in ()).throw(ValueError('HTTP 403'))
        self.q.command(dict(self.spec,op='submit'));self.q.thread.join(4)
        self.q=Queue(self.dest,self.fetch)
        prior=self.q.view()['jobs']
        k=self.q.command(dict(op='plan',mode='resume'))['key']
        self.q.command(dict(op='cancelPlan',key=k))
        self.assertEqual(self.q.view()['jobs'],prior)
        k=self.q.command(dict(op='plan',mode='resume'))['key']
        self.q.command(self.part(k))
        self.assertEqual(self.finish(k)['status'],'ok')
        self.assertEqual(len(self.calls),1)
    def test_block_invalidates_preparation(self):
        k=self.q.command(self.spec)['key']
        self.q.command(self.part(k))
        self.q.command(dict(op='block',until=0))
        with self.assertRaises(ValueError):self.q.command(dict(op='commit',key=k))
        self.assertFalse(self.calls)
if __name__=='__main__':unittest.main(verbosity=2)
