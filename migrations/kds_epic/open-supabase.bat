@echo off
echo Opening Supabase SQL Editor...
echo.
echo Please replace 'YOUR_PROJECT_ID' in the URL with your actual Supabase project ID
echo.
start https://app.supabase.com/project/_/sql
echo.
echo Now copy the migration file:
echo   1. Open: all-migrations-combined.sql
echo   2. Select All (Ctrl+A)
echo   3. Copy (Ctrl+C)
echo   4. Paste in Supabase SQL Editor (Ctrl+V)
echo   5. Click Run
echo.
pause
