@echo off
echo Setting linuxFxVersion for Azure Functions...
set "AZ_CMD=C:\Program Files\Microsoft SDKs\Azure\CLI2\wbin\az.cmd"
call "%AZ_CMD%" functionapp config set --name maapos --resource-group maapos2 --linux-fx-version "Node|22"
if %errorlevel% neq 0 (
    echo Failed to set linuxFxVersion
    exit /b 1
)
echo Done!
pause
