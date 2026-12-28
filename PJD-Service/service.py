import sys, os, time, json, re, msvcrt
from pathlib import Path
BASE=Path(__file__).resolve().parent
temp=BASE/'data'/'temp'
temp.mkdir(parents=True,exist_ok=True)
os.environ['TEMP']=os.environ['TMP']=str(temp)
sys.path.insert(0,str(BASE))
from jobs import Queue,dump

def serve():
    home=BASE/'data';home.mkdir(exist_ok=True)
    handle=(home/'service.lock').open('a+b')
    handle.seek(0)
    try:msvcrt.locking(handle.fileno(),msvcrt.LK_NBLCK,1)
    except OSError:return
    mail=home/'mail';mail.mkdir(exist_ok=True)
    (home/'finished.json').unlink(missing_ok=True)
    queue=Queue(home)
    dump(home/'pid.json',{'pid':os.getpid(),'version':'2.0.10'})
    quit_now=False
    try:
        while not quit_now:
            for path in mail.glob('*.req'):
                if not re.fullmatch('[0-9a-f]{32}',path.stem):continue
                try:
                    if time.time()-path.stat().st_mtime>5 or path.stat().st_size>1000000:
                        path.unlink(missing_ok=True);continue
                    raw=path.read_bytes()
                    path.unlink()
                except OSError:continue
                try:
                    m=json.loads(raw)
                    if m['op']=='exit':
                        if queue.running:raise ValueError('请先暂停任务再退出服务')
                        response={'exited':True};quit_now=True
                    else:response=queue.command(m)
                except ValueError as e:response={'error':str(e)[:160]}
                except Exception:response={'error':'无法处理本地任务，请检查数据目录及磁盘空间'}
                try:dump(path.with_suffix('.res'),response)
                except OSError:pass
                if quit_now:break
            queue.expire_plan()
            if quit_now or queue.finish_exit():break
            time.sleep(.20)
    finally:
        (home/'pid.json').unlink(missing_ok=True)
        handle.close()
if __name__=='__main__':serve()

