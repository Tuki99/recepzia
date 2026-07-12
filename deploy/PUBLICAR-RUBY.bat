@echo off
REM ============================================================
REM  Publica Ruby (rediseno DS) en ruby.recepzia.com
REM  Doble clic aqui. No hace falta abrir terminal ni teclear nada.
REM  Lo escribio Claude entero; esto solo lo dispara desde tu PC.
REM ============================================================
title Publicar Ruby en ruby.recepzia.com

set "BASH=C:\Program Files\Git\bin\bash.exe"
if not exist "%BASH%" set "BASH=C:\Program Files (x86)\Git\bin\bash.exe"
if not exist "%BASH%" (
  echo No encuentro Git Bash. Abre Git Bash a mano y ejecuta:
  echo     bash /c/Users/alber/a/ruby/deploy/run-deploy.sh
  pause
  exit /b 1
)

"%BASH%" -lc "bash /c/Users/alber/a/ruby/deploy/run-deploy.sh"

echo.
echo ============================================================
echo  TERMINADO. Copia TODO el texto de arriba y pegaselo a Claude.
echo  (Si pide la clave SSH, escribela; no se ve al teclear.)
echo ============================================================
pause
