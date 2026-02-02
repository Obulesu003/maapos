@echo off
echo ===================================================
echo MAA POS - Fix Deployment (Remote Build)
echo ===================================================
echo.
echo This script triggers a rebuild on Azure servers.
echo This fixes the "404 Not Found" (bcrypt/native module) issues.
echo.

set "AZ_CMD=C:\Program Files\Microsoft SDKs\Azure\CLI2\wbin\az.cmd"

echo [1/2] Checking Azure Login...
if not exist "%AZ_CMD%" set "AZ_CMD=az"
call "%AZ_CMD%" account show >nul 2>nul
if %errorlevel% neq 0 (
    echo Not logged in. Please run deploy.bat first to login.
    pause
    exit /b 1
)
echo Verified login.

echo.
echo [2/2] Deploying with Remote Build...
echo Uploading source code and installing dependencies on Azure...
echo (This will take a few minutes)
call npx -y azure-functions-core-tools@4 azure functionapp publish maapos --build remote
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Deployment failed.
    echo Please check the error messages above.
    pause
    exit /b 1
)

echo.
echo ===================================================
echo [SUCCESS] Backend fixed and deployed!
echo The Login API should work now.
echo ===================================================
pause
exit /b 0
