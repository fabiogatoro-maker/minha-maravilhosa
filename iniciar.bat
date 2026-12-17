@echo off
setlocal
cd /d "%~dp0"

set "NODE_BIN="
if exist "%~dp0runtime\node.exe" set "NODE_BIN=%~dp0runtime\node.exe"
if not defined NODE_BIN (
  where node >nul 2>nul && set "NODE_BIN=node"
)
if not defined NODE_BIN (
  if exist "%ProgramFiles%\nodejs\node.exe" set "NODE_BIN=%ProgramFiles%\nodejs\node.exe"
)
if not defined NODE_BIN (
  if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "NODE_BIN=%LOCALAPPDATA%\Programs\nodejs\node.exe"
)

if not defined NODE_BIN (
  echo.
  echo  Node.js nao encontrado.
  echo  Instale em https://nodejs.org ^(versao 22.5 ou superior^)
  echo  ou coloque node.exe em runtime\node.exe.
  echo.
  pause
  exit /b 1
)

echo.
echo  Abrindo Entrelacos em http://localhost:3000 ...
start "" cmd /c "timeout /t 2 >nul & start http://localhost:3000"
"%NODE_BIN%" server\index.js
pause
