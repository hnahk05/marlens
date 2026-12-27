@echo off
rem ================================================================
rem  MarLens - chay toan bo (CSDL + backend + frontend) bang 1 lan bam
rem  Cach dung: bam dup run.bat (hoac go "run.bat" o thu muc goc repo)
rem  Lan dau tu cai .venv, node_modules va nap du lieu; cac lan sau chi khoi dong.
rem  Tat: chay stop.bat va dong 2 cua so "MarLens - backend/frontend".
rem ================================================================
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0"
set "ROOT=%~dp0"
title MarLens - khoi dong

echo [1/6] Kiem tra Docker...
docker info >nul 2>&1
if not errorlevel 1 goto docker_ok
echo       Docker chua chay, dang mo Docker Desktop...
if exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" start "" "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
if exist "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe" start "" "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe"
set /a TRIES=0
:wait_docker
ping -n 4 127.0.0.1 >nul
docker info >nul 2>&1
if not errorlevel 1 goto docker_ok
set /a TRIES+=1
if !TRIES! geq 60 (
  echo [LOI] Docker khong khoi dong duoc sau 3 phut. Hay mo Docker Desktop roi chay lai.
  goto fail
)
goto wait_docker
:docker_ok

rem Cong PostgreSQL: may da co PostgreSQL cai san o 5432 thi dung 5433 cho container.
if not defined DB_PORT (
  for /f %%P in ('powershell -NoProfile -Command "$p = Get-NetTCPConnection -LocalPort 5432 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { (Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue).ProcessName } | Where-Object { $_ -and $_ -notmatch 'docker|wslrelay|vpnkit' }; if ($p) { 5433 } else { 5432 }"') do set "DB_PORT=%%P"
)
if not defined DB_PORT set "DB_PORT=5432"
set "DATABASE_URL=postgresql://marlens:marlens@127.0.0.1:%DB_PORT%/marlens"
echo       PostgreSQL cua MarLens dung cong %DB_PORT%

echo [2/6] Khoi dong PostGIS (docker compose)...
docker compose up -d
if errorlevel 1 (
  echo [LOI] docker compose up that bai.
  goto fail
)
set /a TRIES=0
:wait_db
docker compose exec -T db pg_isready -U marlens -d marlens >nul 2>&1
if not errorlevel 1 goto db_ok
set /a TRIES+=1
if !TRIES! geq 40 (
  echo [LOI] PostGIS chua san sang sau 2 phut. Xem: docker compose logs db
  goto fail
)
ping -n 4 127.0.0.1 >nul
goto wait_db
:db_ok
rem Bang, cot moi va VIEW: chay lai khong mat du lieu, nang cap duoc CSDL ban Ha Noi cu
docker compose exec -T db psql -q -U marlens -d marlens -f /docker-entrypoint-initdb.d/schema.sql >nul 2>&1
docker compose exec -T db psql -q -U marlens -d marlens -f /docker-entrypoint-initdb.d/views.sql >nul

echo [3/6] Chuan bi backend (Python .venv)...
if not exist "backend\.venv\Scripts\python.exe" (
  python -m venv backend\.venv || (echo [LOI] Khong tao duoc .venv - kiem tra Python & goto fail)
  backend\.venv\Scripts\python -m pip install -q --upgrade pip
  backend\.venv\Scripts\python -m pip install -q -r backend\requirements.txt || (echo [LOI] pip install that bai & goto fail)
)

echo [4/6] Kiem tra du lieu trong CSDL...
set "N_XA=0"
set "N_DUONG=0"
for /f %%N in ('docker compose exec -T db psql -tA -U marlens -d marlens -c "SELECT count(*) FROM xa_phuong WHERE ma_tinh = '48'"') do set "N_XA=%%N"
for /f %%N in ('docker compose exec -T db psql -tA -U marlens -d marlens -c "SELECT count(*) FROM duong"') do set "N_DUONG=%%N"
if "%N_XA%"=="0" goto load_data
if "%N_DUONG%"=="0" goto load_data
echo       Da co du lieu: %N_XA% xa/phuong Da Nang, %N_DUONG% doan duong - bo qua nap lai.
goto data_ok
:load_data
echo       Chua co du lieu Da Nang, dang nap du lieu (scripts\load_data.py)...
set "PYTHONIOENCODING=utf-8"
backend\.venv\Scripts\python scripts\load_data.py || (echo [LOI] Nap du lieu that bai & goto fail)
:data_ok

echo [5/6] Chuan bi frontend...
if not exist "frontend\node_modules" (
  pushd frontend
  call npm install || (popd & echo [LOI] npm install that bai & goto fail)
  popd
)
if not exist "frontend\.env" copy /y "frontend\.env.example" "frontend\.env" >nul
findstr /r /c:"^VITE_WEMAP_TOKEN=..*" "frontend\.env" >nul
if errorlevel 1 (
  echo.
  echo   [CANH BAO] Chua co token WeMap. Mo frontend\.env, dien sau "VITE_WEMAP_TOKEN="
  echo              roi dong cua so frontend va chay lai run.bat. Ban do se khong hien.
  echo.
)

echo [6/6] Mo backend va frontend trong 2 cua so rieng...
start "MarLens - backend" cmd /k "cd /d "%ROOT%backend" && set "DATABASE_URL=%DATABASE_URL%" && set "CORS_ORIGINS=http://localhost:5173,http://localhost:4173" && .venv\Scripts\python -m uvicorn app.main:app --reload --port 8000"
start "MarLens - frontend" cmd /k "cd /d "%ROOT%frontend" && npm run dev -- --port 5173 --strictPort"

rem Doi backend tra loi truoc: trang web chi tai ranh gioi tinh 1 lan, mo som se bao "Failed to fetch"
echo       Dang cho backend san sang...
set /a TRIES=0
:wait_api
curl -s -f -m 2 -o nul http://127.0.0.1:8000/api/health && goto api_ok
set /a TRIES+=1
if !TRIES! geq 60 (
  echo   [CANH BAO] Backend chua tra loi. Xem loi o cua so "MarLens - backend", sua xong thi tai lai trang web.
  goto api_ok
)
ping -n 2 127.0.0.1 >nul
goto wait_api
:api_ok

rem Doi frontend san sang roi mo trinh duyet
set /a TRIES=0
:wait_web
ping -n 3 127.0.0.1 >nul
curl -s -o nul http://localhost:5173 && goto web_ok
set /a TRIES+=1
if !TRIES! lss 30 goto wait_web
:web_ok
start "" http://localhost:5173

echo.
echo   MarLens dang chay:
echo     Web       http://localhost:5173
echo     API docs  http://localhost:8000/docs
echo     CSDL      %DATABASE_URL%
echo   Tat: chay stop.bat va dong 2 cua so backend/frontend.
echo.
endlocal
exit /b 0

:fail
echo.
pause
endlocal
exit /b 1
