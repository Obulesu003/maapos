@echo off
echo Fixing HEAD...
git symbolic-ref HEAD refs/heads/production
if %errorlevel% neq 0 exit /b %errorlevel%

echo Staging files...
git add .
if %errorlevel% neq 0 exit /b %errorlevel%

echo Committing...
git commit -m "feat: Mobile POS overhaul production"
:: Commit might fail if nothing to commit, that's ignored here roughly or we can check.
:: Proceeding to push.

echo Pushing...
git push -u origin production -f
if %errorlevel% neq 0 exit /b %errorlevel%

echo Done.
