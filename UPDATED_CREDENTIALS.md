# Updated Credentials - Ready to Use

## ✅ All Files Updated

I've updated all seed scripts and documentation with your new credentials:

### **Admin Credentials**
- **Phone:** `ufc2026`
- **Password:** `9519511108`
- **Role:** admin
- **Bcrypt Hash:** `$2b$10$yqypzkziXI3ays9GDukoOujm1J4yRERfeiGMhuEKpRfQcSfaKFKIC`

### **Staff Credentials**
- **Phone:** `staff`
- **Password:** `112233`
- **Role:** waiter
- **Bcrypt Hash:** `$2b$10$kggAj.pmajxsLGt.H6zWoOWJbBfQxY7Evv5EEjZS66JI5Rpehxks6`

---

## 🎯 Next Step: Run the Seed Script

Since your machine can't reach Supabase directly, you need to run the seed script manually in the Supabase SQL Editor.

### **Instructions:**

1. **Open Supabase Dashboard**
   - Go to https://supabase.com/dashboard
   - Select your project

2. **Open SQL Editor**
   - Click on "SQL Editor" in the left sidebar
   - Click "New Query"

3. **Copy the Seed Script**
   - Open the file: `supabase-seed-complete.sql`
   - Copy ALL the contents (Ctrl+A, Ctrl+C)

4. **Paste and Run**
   - Paste into the SQL Editor
   - Click "Run" button
   - Wait for execution to complete

5. **Verify Success**
   - You should see output showing:
     - Outlets: 1
     - Staff: 2
     - Categories: 1
     - Products: 2
     - Kitchen Stations: 5
     - Product Stations: 2
   - And the credentials displayed at the end

---

## 🧪 Test Authentication

After running the seed script, test the login:

```bash
curl -X POST http://localhost:7071/api/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"ufc2026","pin":"9519511108","outletId":"11111111-1111-1111-1111-111111111111"}'
```

**Expected Response:**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "...",
    "name": "Admin User",
    "role": "admin",
    "phone": "ufc2026",
    "outletId": "11111111-1111-1111-1111-111111111111"
  },
  "expiresIn": 86400
}
```

---

## 📋 Files Updated

1. ✅ `supabase-seed-complete.sql` - Updated with new credentials and hashes
2. ✅ `backend/src/scripts/seedUsers.ts` - Updated for consistency
3. ✅ `FIXES_APPLIED.md` - Updated documentation
4. ✅ `TESTING_SUMMARY.md` - Updated test commands

---

## 🚀 After Successful Seeding

Once authentication works, you can run the full test suite:

```bash
bash test-kds-system.sh
```

This will test:
- ✅ All API endpoints
- ✅ Socket.IO real-time events
- ✅ Product-station assignment
- ✅ Order creation workflow
- ✅ KDS status updates

---

## 💡 Quick Reference

**Login to POS (Admin):**
- Phone: `ufc2026`
- PIN: `9519511108`

**Login to POS (Staff):**
- Phone: `staff`
- PIN: `112233`

**Outlet ID (for all requests):**
`11111111-1111-1111-1111-111111111111`

---

**Status:** Ready to seed! Just run the SQL in Supabase SQL Editor.
