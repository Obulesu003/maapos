# Alphanumeric Username Login Setup

## Changes Made

### 1. Updated Backend Validation ✅

File: `backend/src/middleware/validation.ts`

**Before:**
```typescript
phone: z.string().regex(/^\d{10}$/),  // Only 10 digits
```

**After:**
```typescript
phone: z.string().min(3).max(50).regex(/^[a-zA-Z0-9]+$/),  // Alphanumeric allowed
```

### 2. Created Alphanumeric Seed Script ✅

File: `supabase-seed-alphanumeric.sql`

Uses your original usernames:
- **Admin**: Username `ufc2026`, PIN `9519511108`
- **Staff**: Username `staff`, PIN `112233`

## Setup Steps

### Step 1: Restart Backend Server

The validation changes require a server restart:

```bash
# Stop the current backend server (Ctrl+C in the terminal)
# Or kill the process:
taskkill /PID 45516 /F

# Start it again:
cd backend
npm run dev
```

### Step 2: Run the Alphanumeric Seed Script

In Supabase SQL Editor, run:
```sql
-- File: supabase-seed-alphanumeric.sql
```

### Step 3: Test Login

**Test with curl:**
```bash
curl -X POST http://localhost:7071/api/login \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "ufc2026",
    "pin": "9519511108",
    "outletId": "11111111-1111-1111-1111-111111111111"
  }'
```

**Expected response:**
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

### Step 4: Login from Mobile App

**Admin Login:**
- 👤 Username: `ufc2026`
- 🔑 PIN: `9519511108`

**Staff Login:**
- 👤 Username: `staff`
- 🔑 PIN: `112233`

## Validation Rules

The new validation allows:
- ✅ Alphanumeric characters (a-z, A-Z, 0-9)
- ✅ Minimum 3 characters
- ✅ Maximum 50 characters
- ❌ No special characters
- ❌ No spaces

### Valid Examples:
- `ufc2026` ✅
- `staff` ✅
- `admin` ✅
- `manager123` ✅
- `waiter1` ✅

### Invalid Examples:
- `ad` ❌ (too short, min 3 chars)
- `user-name` ❌ (contains hyphen)
- `user name` ❌ (contains space)
- `user@2026` ❌ (contains @)

## Troubleshooting

### Login still fails with "Invalid" error
- Make sure you restarted the backend server
- Check the validation in `backend/src/middleware/validation.ts`
- Verify the change was saved correctly

### Getting 401 "Invalid credentials"
- The username exists in database
- But the PIN is wrong
- Check the seed script was run correctly

### Getting 404 error
- Backend server is not running
- Or the route is incorrect
- Check `http://localhost:7071/api/login` is accessible

## Files Updated

1. ✅ `backend/src/middleware/validation.ts` - Updated validation regex
2. ✅ `supabase-seed-alphanumeric.sql` - Seed script with alphanumeric usernames
3. ✅ `ALPHANUMERIC_LOGIN_SETUP.md` - This guide

## Next Steps

After restarting the backend and running the seed script:
1. ✅ Login should work with alphanumeric usernames
2. 🔧 Consider deploying to Azure with the updated validation
3. 📱 Test from the mobile app
4. 🧪 Create additional staff accounts with alphanumeric usernames
