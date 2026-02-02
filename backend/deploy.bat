@echo off
echo ===================================================
echo MAA POS - Backend Deployment Script (Smart)
echo ===================================================
echo.

set "AZ_CMD=C:\Program Files\Microsoft SDKs\Azure\CLI2\wbin\az.cmd"

echo [1/3] Checking for Azure CLI...
if not exist "%AZ_CMD%" (
    where az >nul 2>nul
    if %errorlevel% neq 0 goto :NoAzureCli
    set "AZ_CMD=az"
)
echo Found Azure CLI.

echo.
echo [2/3] Checking Azure Login status...
call "%AZ_CMD%" account show >nul 2>nul
if %errorlevel% equ 0 (
    echo Already logged in! Skipping login step.
    goto :Deploy
)

echo Not logged in. Initiating login...
echo.
echo ********************************************************
echo IMPORTANT: 
echo 1. Copy the code if displayed (for device login)
echo 2. Complete login in the browser
echo ********************************************************
echo.
call "%AZ_CMD%" login
if %errorlevel% neq 0 goto :LoginFailed

:Deploy
echo.
echo [3/3] Deploying to Azure Function App (maapos)...
echo This may take a few minutes...
call npx -y azure-functions-core-tools@4 azure functionapp publish maapos
if %errorlevel% neq 0 goto :DeployFailed

echo.
echo ===================================================
echo [SUCCESS] Backend deployed successfully!
echo ===================================================
pause
exit /b 0

:NoAzureCli
echo.
echo [ERROR] Azure CLI (az) command not found.
pause
exit /b 1

:LoginFailed
echo.
echo [ERROR] Azure login failed.
pause
exit /b 1

:DeployFailed
echo.
echo [ERROR] Deployment failed.
pause
exit /b 1
