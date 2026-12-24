@echo off
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0dev.ps1" start
if errorlevel 1 pause
