@echo off
rem Dung MarLens: tat cua so backend/frontend do run.bat mo va dung container PostGIS (giu du lieu).
cd /d "%~dp0"
taskkill /fi "WINDOWTITLE eq MarLens - backend*" /t /f >nul 2>&1
taskkill /fi "WINDOWTITLE eq MarLens - frontend*" /t /f >nul 2>&1
docker compose stop
echo Da dung MarLens. Du lieu CSDL van con trong volume marlens_pgdata.
