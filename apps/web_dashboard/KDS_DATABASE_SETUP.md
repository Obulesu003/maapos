# KDS Database Authentication Setup

## Overview

This document explains the database-backed authentication system for KDS (Kitchen Display System). The system provides secure, role-based access control with audit trails.

## ✅ Yes, You Need to Update the Database!

The current system uses **hardcoded credentials in frontend code**. For production, you should:

1. **Run the SQL migration** to create database tables
2. **Test with default PINs** to verify it works
3. **Change default PINs** through admin panel
4. **Monitor login sessions** for security

## Quick Setup (3 Steps)

### Step 1: Run SQL Migration

Open Supabase Dashboard → SQL Editor → Paste this file:
```
apps/web_dashboard/kds_auth_schema.sql
```

Click **"Run"** to create:
- ✅ `kitchen_staff_credentials` table (stores hashed PINs)
- ✅ `kds_login_sessions` table (tracks logins/logouts)
- ✅ `kds_settings` table (configurable settings)
- ✅ 3 RPC functions (verify_kds_pin, update_kds_pin, logout_kds_session)
- ✅ 8 default station credentials

### Step 2: Verify Setup

Check that tables were created:

```sql
SELECT station_id, station_name, role, login_count
FROM kitchen_staff_credentials
ORDER BY role DESC;
```

You should see 8 stations (admin, expo, grill, fryer, salad, dessert, drinks, pizza).

### Step 3: Test Login

Try logging in with default PIN `0000` (admin). The system will now:
- ✅ Verify PIN against database (hashed)
- ✅ Create login session
- ✅ Track IP address and user agent
- ✅ Update last_login_at timestamp

## Database Schema

### Tables Created

#### 1. `kitchen_staff_credentials`
Stores station credentials with **bcrypt-hashed PINs** (never plain text).

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| station_id | TEXT | Unique identifier ('grill', 'admin', etc.) |
| station_name | TEXT | Display name ('Grill Station') |
| role | TEXT | 'admin', 'expo', or 'station' |
| pin_hash | TEXT | Bcrypt hashed PIN |
| is_active | BOOLEAN | Enable/disable station |
| last_login_at | TIMESTAMPTZ | Last successful login |
| login_count | INTEGER | Total logins |

#### 2. `kds_login_sessions`
Audit trail of all logins/logouts.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Session ID |
| credential_id | UUID | Links to kitchen_staff_credentials |
| station_id | TEXT | Which station logged in |
| logged_in_at | TIMESTAMPTZ | Login time |
| logged_out_at | TIMESTAMPTZ | Logout time (NULL if active) |
| ip_address | TEXT | Client IP |
| user_agent | TEXT | Browser/device |
| session_duration_minutes | INTEGER | Calculated on logout |

#### 3. `kds_settings`
Admin-configurable settings per outlet.

| Column | Type | Description |
|--------|------|-------------|
| outlet_id | UUID | Which outlet |
| setting_key | TEXT | Setting name |
| setting_value | JSONB | Setting data |

## Default Credentials

| Station | PIN | Role | Access Level |
|---------|-----|------|--------------|
| Administrator | **0000** | admin | Full access + admin panel |
| Expo (Central) | **1111** | expo | View all stations |
| Grill Station | **2222** | station | Grill orders only |
| Fryer Station | **3333** | station | Fryer orders only |
| Salad Station | **4444** | station | Salad orders only |
| Dessert Station | **5555** | station | Dessert orders only |
| Drinks Station | **6666** | station | Drinks orders only |
| Pizza Station | **7777** | station | Pizza orders only |

**⚠️ IMPORTANT:** Change these PINs in production via `/kds-manage` admin panel!

## Security Features

### 🔐 PIN Hashing
- Uses PostgreSQL `pgcrypto` extension
- Bcrypt algorithm with salt
- PINs never stored in plain text
- Hash comparison server-side only

### 📊 Session Tracking
- Every login creates audit record
- Tracks IP address, user agent, duration
- Useful for security monitoring
- View in admin panel Analytics tab

### 👥 Role-Based Access
- **Admin:** Full access to all stations + admin panel
- **Expo:** View all stations (central display)
- **Station:** Only their specific station's data

## How It Works

### Login Flow

```mermaid
User enters PIN
    ↓
Frontend calls: authenticateStation(pin)
    ↓
API calls: verify_kds_pin(pin)
    ↓
Database verifies bcrypt hash
    ↓
Creates session record
    ↓
Returns: { success, stationId, stationName, role, sessionId }
    ↓
Frontend stores session in localStorage
```

### Logout Flow

```mermaid
User clicks Logout
    ↓
Frontend calls: clearKdsSession()
    ↓
API calls: logout_kds_session(sessionId)
    ↓
Database updates logged_out_at timestamp
    ↓
Calculates session_duration_minutes
    ↓
Frontend clears localStorage
```

## API Functions

### Verify PIN
```typescript
import { verifyKdsPin } from '@/app/lib/api';

const result = await verifyKdsPin('0000');
// Returns: { success: true, stationId: 'admin', role: 'admin', sessionId: '...' }
```

### Update PIN (Admin Only)
```typescript
import { updateKdsPin } from '@/app/lib/api';

const success = await updateKdsPin('grill', '9999');
// Returns: true if successful
```

### Logout Session
```typescript
import { logoutKdsSession } from '@/app/lib/api';

await logoutKdsSession(sessionId);
// Updates session record with logout time
```

## Admin Panel Features

Access `/kds-manage` to:

### PIN Management Tab
- 🔑 Update station PINs
- 👁️ View all credentials
- ⏰ See last login times
- 📈 Track login counts

### Analytics Tab
- 📊 View login session history
- ⏱️ Track session durations
- 🔍 Identify inactive stations
- 📉 Monitor usage patterns

### Session Logs
Query recent logins:
```sql
SELECT
  s.station_id,
  c.station_name,
  s.logged_in_at,
  s.logged_out_at,
  s.session_duration_minutes
FROM kds_login_sessions s
JOIN kitchen_staff_credentials c ON s.credential_id = c.id
ORDER BY s.logged_in_at DESC
LIMIT 20;
```

## Troubleshooting

### Issue: "Invalid PIN" Error

**Solution 1:** Verify migration ran
```sql
SELECT COUNT(*) FROM kitchen_staff_credentials;
-- Should return 8
```

**Solution 2:** Check pgcrypto extension
```sql
SELECT * FROM pg_extension WHERE extname = 'pgcrypto';
-- Should return 1 row
```

**Solution 3:** Verify RPC function
```sql
SELECT * FROM pg_proc WHERE proname = 'verify_kds_pin';
-- Should return 1 row
```

**Solution 4:** Test manually
```sql
SELECT * FROM verify_kds_pin('0000', '127.0.0.1', 'Test');
-- Should return success=true
```

### Issue: System Uses Fallback Mode

Check browser console for:
```
[authenticateStation] Database auth failed, falling back to local
```

**Causes:**
- Supabase connection issue
- RPC function missing
- Permission error

**Fix:**
1. Check Supabase project status
2. Re-run migration SQL
3. Check function permissions

### Issue: Can't Update PIN

**Check:**
1. User logged in as admin (PIN 0000)
2. Station ID matches exactly
3. RPC function `update_kds_pin` exists

## Migration from Hardcoded

The system supports both modes with automatic fallback:

### Current (Before Migration)
- ❌ Hardcoded PINs in frontend code
- ❌ Visible in JavaScript
- ❌ No audit trail
- ❌ Can't change without deployment

### After Migration
- ✅ PINs hashed in database
- ✅ Secure server-side verification
- ✅ Complete audit trail
- ✅ Change PINs via admin panel
- ✅ Falls back to hardcoded if DB unavailable

### Switch is Automatic

Once you run the SQL migration, the system automatically:
1. Tries database authentication first
2. Falls back to hardcoded if database fails
3. Logs which method was used

## Next Steps

After running migration:

1. ✅ **Test Login** - Try PIN 0000 (admin)
2. ✅ **Change PINs** - Update default PINs via admin panel
3. ✅ **Add Stations** - Create new stations if needed
4. ✅ **Monitor Sessions** - Check Analytics tab
5. ✅ **Enable RLS** - Add Row Level Security policies
6. ✅ **Backup** - Export credentials table regularly

## Production Checklist

Before going live:

- [ ] SQL migration completed successfully
- [ ] All 8 default credentials created
- [ ] Default PINs changed to secure values
- [ ] Tested login with each station
- [ ] Verified logout tracking works
- [ ] Admin panel accessible
- [ ] Audit logs being created
- [ ] Database backups configured

## Support

If you encounter issues:

1. **Check logs** - Browser console and Supabase logs
2. **Verify migration** - Confirm tables exist
3. **Test default PINs** - Try 0000 first
4. **Check permissions** - RPC function access
5. **Contact support** - With error messages

---

**Ready to migrate?** Run the SQL file in Supabase SQL Editor and test with PIN 0000!
