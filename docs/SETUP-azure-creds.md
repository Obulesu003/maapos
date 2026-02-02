# Azure Deployment Setup ✅ COMPLETE

## 1. Login to Azure
Run in terminal:
```powershell
az login
```

## 2. Get Subscription ID
Run in terminal:
```powershell
az account show --query id -o tsv
```
*Copy this ID for the next step.*

## 3. Generate credentials json
Run in terminal (replace `SUBSCRIPTION_ID`):
```powershell
az ad sp create-for-rbac --name "maapos-deploy" --role contributor --scopes /subscriptions/SUBSCRIPTION_ID/resourceGroups/MAA_POS --sdk-auth
```
*Copy the entire JSON output. This is your `AZURE_CREDENTIALS`.*

## 4. Get Static Web App Token
1. Go to Azure Portal
2. Search for "Static Web Apps"
3. Click on your `maapos-dashboard` app
4. Click "Manage deployment token"
5. Copy the token. This is your `AZURE_STATIC_WEB_APPS_API_TOKEN`.

## 5. Add to GitHub ✅
1. Go to https://github.com/Obulesu003/maapos/settings/secrets/actions
2. Add `AZURE_CREDENTIALS` (paste JSON)
3. Add `AZURE_STATIC_WEB_APPS_API_TOKEN` (paste token)

## 6. Status
 Secrets configured. Deployment pipeline active.
