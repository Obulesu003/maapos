# MAA POS - Deployment Helper Script
# Usage: .\deploy.ps1 -Target [backend|frontend]

param (
    [string]$Target = "backend",
    [string]$ResourceGroup = "MAA_POS",
    [string]$FunctionAppName = "maapos",
    [string]$PsqlHost = "maapos.postgres.database.azure.com",
    [string]$PsqlUser = "maapos",
    [string]$PsqlDb = "maapos_production"
)

Write-Host "Starting Deployment Process for: $Target" -ForegroundColor Cyan

# Check for Azure CLI
if (!(Get-Command "az" -ErrorAction SilentlyContinue)) {
    Write-Error "Azure CLI (az) is not installed. Please install it first."
    exit 1
}

# 1. Login if needed
Write-Host "Checking Azure login..." -ForegroundColor Yellow
$account = az account show 2>$null
if (!$account) {
    Write-Host "Please log in to Azure:"
    az login
}

if ($Target -eq "backend") {
    Write-Host "📦 Preparing Backend Deployment (Azure Functions)..." -ForegroundColor Cyan
    Set-Location "e:\Code and Use cases\maa\backend"

    # Install dependencies
    Write-Host "Installing dependencies..."
    npm install --production

    Write-Host "📤 Deploying to Azure Function App ($FunctionAppName)..." -ForegroundColor Cyan
    
    # Use functionapp publish
    az functionapp publish --name $FunctionAppName --resource-group $ResourceGroup
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ Backend deployed successfully!" -ForegroundColor Green
        Write-Host "URL: https://$FunctionAppName.azurewebsites.net"
    }
    else {
        Write-Error "Backend deployment failed."
    }

}
elseif ($Target -eq "database") {
    Write-Host "🗄️ Initializing Database..." -ForegroundColor Cyan
    
    # Check for PGPASSWORD environment variable or ask
    if (!$env:PGPASSWORD) {
        $env:PGPASSWORD = Read-Host "Enter PostgreSQL Password" -AsSecureString
        # Convert secure string to plain text for env var
        $BSTR = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($env:PGPASSWORD)
        $env:PGPASSWORD = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($BSTR)
    }

    $ConnectionString = "host=$PsqlHost port=5432 dbname=$PsqlDb user=$PsqlUser password=$env:PGPASSWORD sslmode=require"
    
    # Run schema
    Write-Host "Running Schema migration..."
    
    if (Get-Command "psql" -ErrorAction SilentlyContinue) {
        psql "$ConnectionString" -f "e:\Code and Use cases\maa\backend\src\database\schema.sql"
        if ($LASTEXITCODE -eq 0) {
            Write-Host "✅ Database initialized successfully!" -ForegroundColor Green
        }
    }
    else {
        Write-Error "'psql' command not found. Please install PostgreSQL tools or run schema.sql manually."
    }
}


Write-Host "Done!" -ForegroundColor Cyan
