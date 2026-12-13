@echo off
chcp 65001 >nul
echo.
echo ============================================
echo   🎄 璀璨圣诞树 · 本地预览服务启动中...
echo ============================================
echo.
cd /d "%~dp0"
start "" "http://localhost:8088"
python -m http.server 8088
pause
