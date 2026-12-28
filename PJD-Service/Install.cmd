@echo off
setlocal
cd /d "%~dp0"
set "KEY=HKCU\Software\Google\Chrome\NativeMessagingHosts\com.pjd.local"
if not exist "%~dp0PJDHost.exe" (
 echo Please run Build.cmd first.
 exit /b 1
)
if not exist "%~dp0.venv\Scripts\pythonw.exe" exit /b 1
if not exist "%~dp0com.pjd.local.json" exit /b 1
for /f "tokens=2,*" %%A in ('reg.exe query "%KEY%" /ve 2^>nul ^| findstr.exe REG_SZ') do (
 if /i not "%%B"=="%~dp0com.pjd.local.json" (
   echo Another installation is registered. Check the path first.
   pause
   exit /b 1
 )
)
reg.exe add "%KEY%" /ve /t REG_SZ /d "%~dp0com.pjd.local.json" /f || exit /b 1
echo PJD registered. Open Local Tasks in PJD to start the service.

