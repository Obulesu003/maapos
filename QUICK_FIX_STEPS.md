# Quick Fix Steps - Login Issue

## What Was Fixed

✅ Backend validation updated to accept alphanumeric usernames
✅ Seed script ready with your original credentials
✅ Mobile app updated to use localhost (change to Vercel URL after deployment)
✅ Vercel configuration file created

## 🚀 Do This Now (3 Steps)

### Step 1: Restart Backend Server

```bash
cd E:\Code and Use cases\maa\backend

# Stop current server (Ctrl+C or kill process)
taskkill /PID 45516 /F

# Start fresh
npm run dev
```

**Why?** The validation changes need a server restart to take effect.

### Step 2: Run Seed Script in Supabase

1. Open [Supabase SQL Editor](https://supabase.com/dashboard)
2. Copy contents of `supabase-seed-alphanumeric.sql`
3. Paste and click "Run"

**Why?** This creates users with alphanumeric usernames.

### Step 3: Test Login

**From Mobile App:**
- Username: `ufc2026`
- PIN: `9519511108`

**Or test with curl:**
```bash
curl -X POST http://localhost:7071/api/login \
  -H "Content-Type: application/json" \
  -d "{\"phone\":\"ufc2026\",\"pin\":\"9519511108\",\"outletId\":\"11111111-1111-1111-1111-111111111111\"}"
```

**Expected Result:**
```json
{
  "success": true,
  "token": "eyJ...",
  "user": { ... }
}
```

## 📱 Your Login Credentials

**Admin Account:**
- 👤 Username: `ufc2026`
- 🔑 PIN: `9519511108`
- 🎭 Role: Admin

**Staff Account:**
- 👤 Username: `staff`
- 🔑 PIN: `112233`
- 🎭 Role: Waiter

## ☁️ Deploy to Vercel (When Ready)

After testing locally:

```bash
cd backend
vercel login
vercel
```

Then update mobile app with your Vercel URL in `auth_service.dart`.

## 📝 Files Created/Updated

1. ✅ `backend/src/middleware/validation.ts` - Updated validation
2. ✅ `backend/vercel.json` - Vercel config
3. ✅ `supabase-seed-alphanumeric.sql` - Seed script
4. ✅ `apps/mobile_pos/lib/core/services/auth_service.dart` - Updated URL
5. ✅ `VERCEL_DEPLOYMENT_GUIDE.md` - Full deployment guide
6. ✅ `QUICK_FIX_STEPS.md` - This file

## 🔧 Troubleshooting

**Still getting "Invalid" error?**
- Make sure backend server was restarted (Step 1)
- Check validation file was saved: `backend/src/middleware/validation.ts`

**Getting 401 "Invalid credentials"?**
- Run the seed script again (Step 2)
- Check you're using correct username/PIN

**Can't connect from mobile app?**
- Make sure backend is running on port 7071
- Check `auth_service.dart` has `localhost:7071` for local testing

## Need Help?

Check the detailed guides:
- `VERCEL_DEPLOYMENT_GUIDE.md` - Full deployment instructions
- `ALPHANUMERIC_LOGIN_SETUP.md` - Validation changes explained
