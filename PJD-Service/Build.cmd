@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if not exist ".venv\Scripts\pythonw.exe" (
 echo Create .venv and install requirements.txt first. See README.txt.
 exit /b 1
)
".venv\Scripts\python.exe" -I -B -c "from PIL import Image; from lxml import html" || exit /b 1
set "CSC=%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%SystemRoot%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%CSC%" (
 echo Missing the .NET Framework 4.x C sharp compiler.
 exit /b 1
)
"%CSC%" /nologo /codepage:65001 /target:winexe /optimize+ /out:PJDHost.exe /reference:System.Windows.Forms.dll /reference:System.Web.Extensions.dll PJDHost.cs || exit /b 1
echo PJDHost.exe built. Run Install.cmd to register it for this Windows account.
