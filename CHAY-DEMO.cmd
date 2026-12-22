@echo off
setlocal
for /f "tokens=2 delims=:" %%c in ('chcp') do set "oldcp=%%c"
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo Cần cài Node.js 22.13 trở lên để mở ứng dụng.
  goto :fail
)
where.exe npm.cmd >nul 2>&1
if errorlevel 1 (
  echo Cần cài npm đi kèm Node.js.
  goto :fail
)
node.exe -e "const [m,n]=process.versions.node.split('.').map(Number); process.exit(m>22 || m===22 && n>=13 ? 0 : 1)"
if errorlevel 1 (
  echo Cần cập nhật Node.js lên 22.13 trở lên.
  goto :fail
)
if not exist "backend\node_modules\@nestjs\core\package.json" (
  call npm.cmd --prefix backend ci --prefer-offline --no-fund --no-audit
  if errorlevel 1 goto :fail
)
if not exist "frontend\node_modules\vite\package.json" (
  call npm.cmd --prefix frontend ci --prefer-offline --no-fund --no-audit
  if errorlevel 1 goto :fail
)
if not exist "demo-win\node_modules\@embedded-postgres\windows-x64\native\bin\initdb.exe" (
  call npm.cmd --prefix demo-win ci --prefer-offline --no-fund --no-audit
  if errorlevel 1 goto :fail
)
node.exe demo-win\check-build.cjs
if errorlevel 2 goto :fail
if errorlevel 1 (
  echo Đang biên dịch ứng dụng. Vui lòng đợi...
  call npm.cmd run build:all
  if errorlevel 1 goto :fail
)
if /i "%~1"=="--check" (
  node.exe demo-win\run.cjs --check
) else (
  echo Đang mở Cổng học vụ. Giữ cửa sổ này cho đến khi kết thúc demo.
  node.exe demo-win\run.cjs --open
)
if errorlevel 1 goto :fail
popd
if defined oldcp chcp %oldcp% >nul
exit /b 0
:fail
echo Không mở được ứng dụng. Kiểm tra thông báo lỗi ở trên.
if /i not "%~1"=="--check" pause
popd
if defined oldcp chcp %oldcp% >nul
exit /b 1
