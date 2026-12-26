@echo off
rem Starts a local web server for the menu page (needs Node.js). Close this window or press Ctrl+C to stop.
cd /d "%~dp0"
echo.
echo  Monarch Imperial menu page
echo  On this computer:      http://localhost:3000
echo  On the same Wi-Fi:     http://YOUR-IP:3000  (run "ipconfig" to see your IPv4 address)
echo  Press Ctrl+C or close this window to stop.
echo.
call npx.cmd --yes serve . -l 3000
pause
