@echo off
setlocal
cd /d "%~dp0"
set "TEMP=%~dp0data\temp"
set "TMP=%TEMP%"
if not exist "%TEMP%" mkdir "%TEMP%"
set "PYW=%~dp0.venv\Scripts\pythonw.exe"
if not exist "%PYW%" (
 echo Python runtime with Pillow and lxml is required. See README.txt.
 pause
 exit /b 1
)
start "" /b "%PYW%" -I -B "%~dp0service.py"

