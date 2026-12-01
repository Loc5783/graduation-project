@echo off
setlocal
set ADB="%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"

echo ========================================
echo   Dang ket noi dien thoai qua USB...
echo ========================================

if not exist %ADB% (
  echo [LOI] Khong tim thay adb.exe tai %ADB%
  echo Hay kiem tra lai duong dan Android SDK.
  pause
  exit /b 1
)

echo.
echo 1. Danh sach thiet bi:
%ADB% devices

echo.
echo 2. Chuyen tiep cong 5000 qua USB...
%ADB% reverse tcp:5000 tcp:5000

if %ERRORLEVEL% EQU 0 (
  echo.
  echo ========================================
  echo   THANH CONG! Dien thoai da san sang
  echo   ket noi toi backend qua 127.0.0.1:5000
  echo ========================================
) else (
  echo.
  echo [LOI] Chuyen tiep cong that bai. Kiem tra:
  echo  - Dien thoai da bat USB debugging chua?
  echo  - Da bam "Cho phep" tren dien thoai chua?
  echo  - Cap USB co ho tro truyen du lieu khong?
)

echo.
pause
