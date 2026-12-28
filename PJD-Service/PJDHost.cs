using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using System.Collections.Generic;
using System.Web.Script.Serialization;

class PJDHost {
    const string Origin="chrome-extension://bhhpklnkkhhhpcihidgmnknpiahobpaa/";
    static readonly string Home=AppDomain.CurrentDomain.BaseDirectory;
    static readonly string Data=Path.Combine(Home,"data");
    static readonly string Mail=Path.Combine(Data,"mail");
    static readonly JavaScriptSerializer Json=new JavaScriptSerializer();

    static byte[] Encode(object value){return Encoding.UTF8.GetBytes(Json.Serialize(value));}
    static byte[] Offline(string error){return Encode(new {error=error,offline=true});}

    // The worker holds this file open for its entire lifetime. A stale pid.json is not proof of life.
    static bool Running(){
        try{
            using(File.Open(Path.Combine(Data,"service.lock"),FileMode.Open,FileAccess.Read,FileShare.None)){}
            return false;
        }catch(FileNotFoundException){return false;}
        catch(DirectoryNotFoundException){return false;}
        catch(IOException e){
            if((e.HResult&0xffff)==32)return true; // ERROR_SHARING_VIOLATION
            throw;
        }
    }
    static bool StartWorker(){
        string py=Path.Combine(Home,@".venv\Scripts\pythonw.exe");
        string script=Path.Combine(Home,"service.py");
        if(!File.Exists(py)||!File.Exists(script))return false;
        Directory.CreateDirectory(Mail);
        // No command, arguments, or executable path are taken from the incoming message.
        var info=new ProcessStartInfo(py,"-I -B \""+script+"\""){
            WorkingDirectory=Home, UseShellExecute=true, WindowStyle=ProcessWindowStyle.Hidden
        };
        using(var worker=Process.Start(info)){
            var watch=Stopwatch.StartNew();
            while(watch.ElapsedMilliseconds<12000){
                if(Running())return true;
                if(worker!=null && worker.HasExited)return Running();
                Thread.Sleep(50);
            }
        }
        return false;
    }
    static byte[] Stopped(string op){
        string last=Path.Combine(Data,"finished.json");
        if(op=="status" && File.Exists(last))return File.ReadAllBytes(last);
        return Offline("服务未运行。点击「启动并连接」即可启动。");
    }
    static byte[] Exchange(byte[] payload,string op){
        var stem=Path.Combine(Mail,Guid.NewGuid().ToString("N"));
        string req=stem+".req",res=stem+".res",tmp=stem+".tmp";
        try{
            File.WriteAllBytes(tmp,payload);
            File.Move(tmp,req);
            for(int i=0;i<120;i++){
                if(File.Exists(res))return File.ReadAllBytes(res);
                if(i>0 && i%5==0 && !Running()){
                    if(File.Exists(res))return File.ReadAllBytes(res);
                    return Stopped(op);
                }
                Thread.Sleep(50);
            }
            return Offline("服务暂未响应。请稍后点击「启动并连接」核对状态。");
        }finally{
            foreach(var file in new[]{req,res,tmp})try{File.Delete(file);}catch(IOException){}
        }
    }
    static byte[] Handle(string op,byte[] payload){
        if(op=="connect"){
            if(!Running() && !StartWorker())
                return Offline("自动启动失败，请检查 PJD-Service 文件和 Python 运行环境，或使用 Start.cmd。");
            // A trusted click can start the idle worker and query it, never submit or resume a job.
            return Exchange(Encode(new {op="status"}),op);
        }
        if(!Running())return Stopped(op);
        if(op=="folder"){
            using(var picker=new FolderBrowserDialog()){
                picker.Description="选择 PJD 本地服务的 ZIP 输出目录";
                picker.ShowNewFolderButton=true;
                if(picker.ShowDialog()!=DialogResult.OK)return Encode(new {error="已取消选择"});
                payload=Encode(new {op="folder",path=picker.SelectedPath});
            }
        }
        var result=Exchange(payload,op);
        if(op=="exit" && Json.Deserialize<Dictionary<string,object>>(Encoding.UTF8.GetString(result)).ContainsKey("exited"))
            for(int i=0;i<40 && Running();i++)Thread.Sleep(50);
        return result;
    }
    static byte[] ReadRequest(){
        var input=new BinaryReader(Console.OpenStandardInput());
        int length=input.ReadInt32();
        if(length<2||length>1000000)throw new InvalidDataException();
        var payload=input.ReadBytes(length);
        if(payload.Length!=length)throw new InvalidDataException();
        var m=Json.Deserialize<Dictionary<string,object>>(Encoding.UTF8.GetString(payload));
        string op=m["op"] as string;
        if(op!="connect" && op!="exit")return Handle(op,payload);
        // Sequence simultaneous clicks in different managers, including a click just after Exit.
        using(var gate=new Mutex(false,@"Local\PJD-bhhpklnkkhhhpcihidgmnknpiahobpaa-connect")){
            try{if(!gate.WaitOne(18000))return Offline("服务正在切换状态，请稍后重新连接。");}
            catch(AbandonedMutexException){}
            try{return Handle(op,payload);}finally{gate.ReleaseMutex();}
        }
    }
    [STAThread] static void Main(string[] args){
        if(args.Length==0||args[0]!=Origin)return;
        byte[] result;
        try{
            result=ReadRequest();
            if(result.Length>980000)throw new InvalidDataException();
        }catch(Exception){
            result=Offline("本地通信失败，请检查服务和目录权限，必要时运行 Start.cmd。");
        }
        using(var output=new BinaryWriter(Console.OpenStandardOutput())){
            output.Write(result.Length);output.Write(result);output.Flush();
        }
    }
}
