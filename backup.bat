@echo off
setlocal
cd /d "%~dp0"

set "NODE_BIN="
if exist "%~dp0runtime\node.exe" set "NODE_BIN=%~dp0runtime\node.exe"
if not defined NODE_BIN (
  where node >nul 2>nul && set "NODE_BIN=node"
)
if not defined NODE_BIN (
  echo Node.js nao encontrado. Instale em https://nodejs.org ou coloque node.exe em runtime\node.exe.
  pause
  exit /b 1
)

set "TMP_DIR=backups\_tmp"
if exist "%TMP_DIR%" rmdir /s /q "%TMP_DIR%"

"%NODE_BIN%" server\backup.js "%TMP_DIR%"
if errorlevel 1 (
  echo Falha ao criar o backup.
  pause
  exit /b 1
)

powershell -NoProfile -Command "Compress-Archive -Path 'backups\_tmp\*' -DestinationPath ('backups\entrelacos-backup-' + (Get-Date -Format 'yyyy-MM-dd_HH-mm-ss') + '.zip') -Force"
rmdir /s /q "backups\_tmp"

echo.
echo Backup concluido na pasta backups\.
pause
