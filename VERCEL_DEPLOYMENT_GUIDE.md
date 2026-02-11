# MAA POS - Vercel + Supabase Deployment Guide

## Architecture

- **Frontend/Mobile**: Flutter Mobile App
- **Backend API**: Node.js Express (Deployed on Vercel)
- **Database**: PostgreSQL (Supabase)

## Current Setup

✅ Backend validation updated to support alphanumeric usernames
✅ Supabase database configured
✅ Local development working on `localhost:7071`

## Step 1: Restart Backend Server (Local)

To apply the alphanumeric validation changes:

```bash
cd backend

# If server is running, stop it (Ctrl+C or):
taskkill /PID 45516 /F

# Start fresh:
npm run dev
```

## Step 2: Run Alphanumeric Seed Script

1. Open [Supabase SQL Editor](https://supabase.com/dashboard)
2. Navigate to your project
3. Go to SQL Editor
4. Copy and paste the contents of `supabase-seed-alphanumeric.sql`
5. Click "Run"

**Login Credentials After Seeding:**
- 👤 Admin: Username `ufc2026`, PIN `9519511108`
- 👤 Staff: Username `staff`, PIN `112233`

## Step 3: Deploy Backend to Vercel

### Prerequisites
- Vercel account
- Vercel CLI installed: `npm i -g vercel`

### Deployment Steps

```bash
cd backend

# Login to Vercel
vercel login

# Deploy
vercel

# Follow prompts:
# - Project name: maapos-backend
# - Framework: Other
# - Build command: npm run build
# - Output directory: dist
```

### Environment Variables on Vercel

Add these in Vercel Dashboard → Settings → Environment Variables:

```env
DATABASE_URL=postgresql://postgres:P7ZpLV%258ge%2FK-mu@db.nmncckfvrmqraupkfqgm.supabase.co:5432/postgres?sslmode=require
JWT_SECRET=maapos-jwt-secret-key-2026
NODE_ENV=production
PORT=7071
SUPABASE_URL=https://nmncckfvrmqraupkfqgm.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5tbmNja2Z2cm1xcmF1cGtmcWdtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk3MDMzNDgsImV4cCI6MjA4NTI3OTM0OH0.FgfVldC3QK6dy6aIc9UoyY_Imh0F5306MM4xJmnfm78
```

After deployment, Vercel will give you a URL like:
```
https://maapos-backend.vercel.app
```

## Step 4: Update Mobile App API URL

Edit `apps/mobile_pos/lib/core/services/auth_service.dart`:

```dart
static const String _baseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'https://YOUR-VERCEL-URL.vercel.app/api',  // Replace with your Vercel URL
);
```

### For Development (Local Backend)
```bash
flutter run --dart-define=API_BASE_URL=http://localhost:7071/api
```

### For Production (Vercel Backend)
```bash
flutter run --dart-define=API_BASE_URL=https://YOUR-VERCEL-URL.vercel.app/api
```

## Step 5: Test Login

### Test Locally
```bash
curl -X POST http://localhost:7071/api/login \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "ufc2026",
    "pin": "9519511108",
    "outletId": "11111111-1111-1111-1111-111111111111"
  }'
```

### Test Vercel Deployment
```bash
curl -X POST https://YOUR-VERCEL-URL.vercel.app/api/login \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "ufc2026",
    "pin": "9519511108",
    "outletId": "11111111-1111-1111-1111-111111111111"
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "token": "eyJ...",
  "user": {
    "id": "...",
    "name": "Admin User",
    "role": "admin",
    "outletId": "11111111-1111-1111-1111-111111111111"
  }
}
```

## Vercel Configuration

Create `backend/vercel.json`:

```json
{
  "version": 2,
  "builds": [
    {
      "src": "src/server.ts",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/api/(.*)",
      "dest": "src/server.ts"
    }
  ]
}
```

## Troubleshooting

### 1. Login fails with "Invalid" error (400)
- **Cause**: Backend still using old validation
- **Fix**: Restart backend server

### 2. Login fails with "Invalid credentials" (401)
- **Cause**: User doesn't exist or PIN is wrong
- **Fix**: Run the seed script again

### 3. Connection error from mobile app
- **Cause**: Wrong API URL
- **Fix**: Check `auth_service.dart` has correct URL

### 4. Vercel deployment fails
- **Cause**: Missing environment variables or build errors
- **Fix**:
  - Check all env vars are set in Vercel Dashboard
  - Check build logs for TypeScript errors
  - Ensure `npm run build` works locally

### 5. Database connection fails on Vercel
- **Cause**: DATABASE_URL not set correctly
- **Fix**:
  - Copy exact connection string from Supabase
  - URL encode special characters in password
  - Add `?sslmode=require` at the end

## Monitoring

### Check Vercel Logs
```bash
vercel logs YOUR-DEPLOYMENT-URL
```

### Check Supabase Logs
1. Go to Supabase Dashboard
2. Navigate to "Logs" section
3. Check for failed queries

## Production Checklist

Before going live:

- [ ] Environment variables set on Vercel
- [ ] Database seeded with real data
- [ ] JWT_SECRET changed to strong random value
- [ ] SSL enabled (Vercel handles this)
- [ ] Rate limiting configured
- [ ] Error monitoring setup (Sentry, LogRocket, etc.)
- [ ] Backup strategy for Supabase
- [ ] Mobile app pointing to production URL
- [ ] Test all API endpoints
- [ ] Test login flow end-to-end

## Support

If you encounter issues:
1. Check backend logs in Vercel Dashboard
2. Check Supabase logs for database errors
3. Test API endpoints with curl
4. Verify environment variables are set correctly
