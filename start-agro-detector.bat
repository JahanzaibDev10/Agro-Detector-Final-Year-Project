@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0scripts\agro.ps1" dev
if errorlevel 1 pause
