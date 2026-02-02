@echo off
echo ===================================================
echo MAA POS - Configuration Publisher
echo ===================================================
echo.

set "AZ_CMD=C:\Program Files\Microsoft SDKs\Azure\CLI2\wbin\az.cmd"

echo [1/4] Checking Azure Login...
if not exist "%AZ_CMD%" set "AZ_CMD=az"
call "%AZ_CMD%" account show >nul 2>nul
if %errorlevel% neq 0 (
    echo Not logged in. Please run deploy.bat first to login.
    pause
    exit /b 1
)
echo Verified login.

echo.
echo [2/4] Backing up local settings...
if exist local.settings.json copy /Y local.settings.json local.settings.backup.json >nul

echo.
echo [3/4] Preparing production settings...
copy /Y local.settings.production.json local.settings.json >nul

echo.
echo [4/4] Publishing settings to Azure (maapos)...
echo This configures your database connection and secrets in the cloud.
call npx -y azure-functions-core-tools@4 azure functionapp publish maapos --publish-local-settings -y
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to publish settings.
    echo Restoring backup...
    copy /Y local.settings.backup.json local.settings.json >nul
    pause
    exit /b 1
)

echo.
echo [CLEANUP] Restoring local dev settings...
copy /Y local.settings.backup.json local.settings.json >nul

echo.
echo ===================================================
echo [SUCCESS] Configuration updated! 
echo The website should connect now.
echo ===================================================
pause
exit /b 0
