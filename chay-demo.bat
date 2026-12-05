@echo off
setlocal
cd /d "%~dp0"

echo ========================================
echo   KHOI DONG SMART HOME PRIVACY DASHBOARD
echo ========================================

where node >nul 2>nul
if errorlevel 1 (
  echo [LOI] Chua cai Node.js. Tai tai https://nodejs.org roi chay lai.
  pause
  exit /b 1
)

if not exist "backend\.env" (
  echo [LOI] Thieu file backend\.env. Sao chep backend\.env.example thanh backend\.env roi dien gia tri.
  pause
  exit /b 1
)

if not exist "backend\node_modules" (
  echo Dang cai thu vien backend...
  call npm --prefix backend install
)
if not exist "frontend\node_modules" (
  echo Dang cai thu vien web...
  call npm --prefix frontend install
)

echo.
echo 1. Mo backend (cong 5000) trong cua so rieng...
start "Smart Home - Backend" cmd /k "npm --prefix backend start"

echo 2. Mo web (cong 5180) trong cua so rieng...
start "Smart Home - Web" cmd /k "npm --prefix frontend run dev"

echo 3. Cho web san sang roi mo trinh duyet...
timeout /t 8 /nobreak >nul
start "" http://localhost:5180

echo.
echo ========================================
echo   Web:      http://localhost:5180
echo   Dien thoai cung Wi-Fi: http://^<IP-may-tinh^>:5000 trong app
echo   Tat: dong 2 cua so "Smart Home - Backend" va "Smart Home - Web"
echo.
echo   Thu giao dien khi chua co mach ESP (so lieu co nhan "Gia lap"):
echo     npm --prefix backend run devices:simulate
echo ========================================
echo.
pause
