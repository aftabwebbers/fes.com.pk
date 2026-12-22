@echo off
title Push Falcon English School to GitHub
cd /d "%~dp0"
echo ===================================================================
echo     FALCON ENGLISH SCHOOL - PUSH CODE TO GITHUB
echo     Target Repo: https://github.com/aftabwebbers/fes.com.pk.git
echo ===================================================================
echo.
echo Step 1: Adding all files and committing...
git add .
git commit -m "Deploy complete Falcon English School website with Admin CMS" >nul 2>&1
echo Done!
echo.
echo Step 2: Pushing to GitHub (main branch)...
echo.
echo (NOTE: If GitHub login window opens, please sign in with your account: aftabwebbers)
echo.

git push -u origin main

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ===================================================================
    echo   SUCCESS! All files uploaded to GitHub successfully!
    echo ===================================================================
    echo.
    echo To make your website live on the internet via GitHub Pages:
    echo 1. Open: https://github.com/aftabwebbers/fes.com.pk/settings/pages
    echo 2. Under 'Build and deployment', choose 'Deploy from a branch'
    echo 3. Select branch 'main' and folder '/ (root)', then click Save!
    echo.
    echo In 1 minute your website will be live at:
    echo https://aftabwebbers.github.io/fes.com.pk/
    echo ===================================================================
) else (
    echo.
    echo ===================================================================
    echo   PERMISSION / LOGIN ERROR DETECTED!
    echo ===================================================================
    echo Windows Credential Manager is currently logged in with another account.
    echo.
    echo Quick Fix:
    echo 1. Open Windows Credential Manager (Start Menu -> Credential Manager)
    echo 2. Go to 'Windows Credentials'
    echo 3. Under 'Generic Credentials', find 'git:https://github.com' and click 'Remove'
    echo 4. Run this push-to-github.bat file again and log in as aftabwebbers!
    echo ===================================================================
)

echo.
pause
