# Login Issue Fix Guide

## Problem Summary

You were unable to login after running the seed script. The issue was caused by **phone number validation mismatch**.

### Root Cause

1. **Backend Validation** (`backend/src/middleware/validation.ts`):
   ```typescript
   phone: z.string().regex(/^\d{10}$/),  // Requires EXACTLY 10 digits
   ```

2. **Your Seed Data**:
   - Used `ufc2026` (alphanumeric)
   - Used `staff` (alphabetic)

3. **Result**: Validation failed with error `"phone":["Invalid"]`

## Solution

Run the **fixed seed script** with valid 10-digit phone numbers:

### Step 1: Run the Fixed Seed Script

Open your Supabase SQL Editor and run:

```bash
E:\Code and Use cases\maa\supabase-seed-fixed.sql
```

### Step 2: Login Credentials

**Admin Account:**
- 📱 Phone: `9519511108`
- 🔑 PIN: `9999`
- 👤 Role: Admin

**Staff Account:**
- 📱 Phone: `9876543210`
- 🔑 PIN: `1234`
- 👤 Role: Waiter

### Step 3: Update Your App Config

If you're testing locally, make sure your backend is running:

```bash
cd backend
npm run dev
```

The backend should be running on `http://localhost:7071`.

### Step 4: Update Mobile App (if needed)

The mobile app is currently pointing to Azure (`https://maapos.azurewebsites.net`), which returned a 404 error.

To test locally, update `apps/mobile_pos/lib/core/services/auth_service.dart` line 14:

```dart
static const String _baseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://localhost:7071/api',  // Change from Azure to local
);
```

Or run with environment variable:
```bash
flutter run --dart-define=API_BASE_URL=http://localhost:7071/api
```

## Technical Details

### Bcrypt Hashes Generated

The fixed seed script uses these hashes:

```sql
-- Admin PIN '9999'
'$2b$10$dNFPief/M.2ZwXMqdQhE5.7Nrl5tmfj/25sY/nu14ChG7vat/YIDe'

-- Staff PIN '1234'
'$2b$10$X1oWVyjQXcrupnKOfXZpH.XDSLK6Dk4CORNPsPlMR4p4xoP4qkTUS'
```

These have been verified to work correctly with bcrypt comparison.

### Foreign Key Handling

The fixed script uses **UPDATE instead of DELETE** to avoid foreign key constraint errors. If staff records are referenced by orders, they will be updated instead of deleted.

## Testing

Test the login with curl:

```bash
curl -X POST http://localhost:7071/api/login \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "9519511108",
    "pin": "9999",
    "outletId": "11111111-1111-1111-1111-111111111111"
  }'
```

Expected response:
```json
{
  "success": true,
  "token": "eyJ...",
  "user": {
    "id": "...",
    "name": "Admin User",
    "role": "admin",
    "outletId": "11111111-1111-1111-1111-111111111111"
  },
  "expiresIn": 86400
}
```

## Files Created

1. ✅ `supabase-seed-fixed.sql` - Fixed seed script with valid phone numbers
2. ✅ `backend/test-login.js` - Script to test bcrypt hashes
3. ✅ `backend/generate-correct-hashes.js` - Script to generate new hashes
4. ✅ `backend/test-api-login.js` - Script to test API endpoints

## Next Steps

After running the fixed seed script:

1. ✅ Login should work with the new credentials
2. 🔍 Check if Azure deployment needs updating (API returned 404)
3. 📱 Update mobile app to point to correct backend URL
4. 🧪 Test all login scenarios (admin, staff, invalid credentials)

## Alternative: Relax Phone Validation

If you prefer to keep alphanumeric usernames, you can modify the validation in `backend/src/middleware/validation.ts`:

```typescript
export const StaffLoginSchema = z.object({
  phone: z.string().min(3).max(20),  // Allow alphanumeric
  pin: z.string().min(4).max(50),
  outletId: z.string().uuid(),
});
```

But **it's better to use proper 10-digit phone numbers** for a production system.
