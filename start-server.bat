@echo off
title Falcon English School - Server & Admin
cd /d "%~dp0"
echo ===================================================
echo   FALCON ENGLISH SCHOOL - SERVER IS STARTING...
echo ===================================================
echo.
echo Opening Website: http://localhost:3000/
echo Opening Admin:   http://localhost:3000/admin
echo.
echo Admin Login:
echo Username: admin
echo Password: kamran123
echo.
echo (Do not close this window while using the website)
echo ===================================================

start http://localhost:3000/admin
node server.js
pause

