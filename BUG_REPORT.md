# KDS System Bug Report - 2026-02-11

## 🔴 Critical Issues (System Blockers)

### 1. **Authentication Failure** ⚠️ CRITICAL
**Location:** Backend API `/api/login`
**Status:** ❌ BLOCKING

**Issue:**
- Login endpoint returns `{"error":"Login failed"}` for valid credentials
- Cannot authenticate to test any protected endpoints

**Root Cause:**
- Backend expects data in PostgreSQL/Azure (via Drizzle ORM)
- Database is actually Supabase
- Staff data may not be seeded or connection is failing

**Evidence:**
```bash
curl -X POST http://localhost:7071/api/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"9606309213","pin":"@ccesseR831","outletId":"11111111-1111-1111-1111-111111111111"}'

Response: {"error":"Login failed"}
```

**Impact:** Cannot test any authenticated endpoints

**Fix Required:**
1. Verify database connection string in `backend/.env`
2. Check if staff table has data:
   ```sql
   SELECT * FROM staff WHERE phone = '9606309213';
   ```
3. Run seed script if missing:
   ```bash
   cd backend && npm run seed
   ```
4. Ensure outlet exists with ID `11111111-1111-1111-1111-111111111111`

---

### 2. **Database Connection Mismatch** ⚠️ CRITICAL
**Location:** Backend + Frontend
**Status:** ❌ CONFIGURATION

**Issue:**
- Backend configured for multiple database modes (Supabase .env vs Azure .env.production)
- Frontend uses Supabase directly
- Unclear which database is active

**Files Affected:**
- `backend/.env` - Points to Supabase
- `backend/.env.production` - Points to Azure PostgreSQL
- `backend/drizzle.config.ts` - Loads .env.production first
- `apps/web_dashboard/app/lib/api.ts` - Uses Supabase client

**Fix Required:**
1. Choose ONE database (recommend Supabase for consistency)
2. Update `backend/drizzle.config.ts` to load correct .env
3. Ensure backend DB connection uses same credentials as frontend
4. Document which database is "source of truth"

---

## 🟡 High Priority Issues

### 3. **Missing Station-Order Integration**
**Location:** `backend/src/routes/orders.ts`
**Status:** ⚠️ INCOMPLETE

**Issue:**
- When POS creates order, `station_id` is NOT automatically assigned based on `product_stations`
- Orders created without station assignment won't appear on correct KDS screens

**Current Behavior:**
```typescript
// Order creation does NOT check product_stations table
await db.insert(orderItems).values(items);
```

**Expected Behavior:**
```typescript
// For each item, lookup station from product_stations
for (const item of items) {
  const [assignment] = await db
    .select({ stationId: productStations.stationId })
    .from(productStations)
    .where(eq(productStations.productId, item.productId))
    .limit(1);

  if (assignment) {
    item.stationId = assignment.stationId;
  }
}
```

**Impact:** KDS screens won't show orders unless manually assigned

**Fix:** Update order creation logic in `backend/src/routes/orders.ts`

---

### 4. **Socket.IO Event Not Emitted on Order Creation**
**Location:** `backend/src/routes/orders.ts`
**Status:** ⚠️ MISSING

**Issue:**
- Order creation doesn't emit `kds:new_order` Socket.IO event
- KDS TVs won't receive real-time updates for new orders

**Current Behavior:**
- Order created successfully
- No Socket.IO event emitted
- KDS screens don't update until refresh

**Expected Behavior:**
```typescript
// After order creation
emitKdsEvent(outletId, null, KDS_EVENTS.NEW_ORDER, {
  orderId: order.id,
  items: orderItems,
  createdAt: order.createdAt,
});
```

**Impact:** Real-time KDS updates don't work

**Fix:** Add event emission to order creation endpoint

---

## 🟢 Medium Priority Issues

### 5. **Product Assignment UI Missing Validation**
**Location:** `apps/web_dashboard/app/(authenticated)/admin/stations/page.tsx`
**Status:** ⚠️ UX ISSUE

**Issue:**
- Can assign 0 products (empty assignment)
- No confirmation when removing all products
- No visual feedback showing assignment count on station list

**Fix:**
1. Disable "Assign" button when no products selected
2. Add confirmation: "Remove all products from station?"
3. Show assigned product count badge on station cards

---

### 6. **KDS Status Field Not Used Consistently**
**Location:** Multiple
**Status:** ⚠️ DATA INCONSISTENCY

**Issue:**
- Code uses both `kotStatus` and `kdsStatus` interchangeably
- Frontend may query wrong field
- Database has both columns

**Evidence:**
- `orderItems` table has: `kot_status` AND `kds_status`
- API accepts both fields in update endpoint
- Unclear which is "source of truth"

**Fix:**
1. Decide: Use ONLY `kds_status` going forward
2. Deprecate `kot_status` (or use for KOT printing only)
3. Update all queries to use consistent field

---

### 7. **No Error Handling in Product Assignment**
**Location:** `apps/web_dashboard/app/(authenticated)/admin/stations/page.tsx`
**Status:** ⚠️ ERROR HANDLING

**Issue:**
- Network errors show generic "Failed to save"
- No retry mechanism
- Assignment state not rolled back on failure

**Fix:**
1. Show specific error messages
2. Add retry button
3. Preserve form state on error

---

## 🔵 Low Priority Issues (Nice to Have)

### 8. **No Loading State for Station Products**
**Location:** `apps/web_dashboard/app/(authenticated)/admin/stations/page.tsx`
**Status:** ℹ️ UX

**Issue:**
- Modal shows "Loading products..." but checkboxes appear disabled
- No skeleton UI

**Fix:** Add proper loading skeleton

---

### 9. **Missing Product Search in Assignment Modal**
**Location:** `apps/web_dashboard/app/(authenticated)/admin/stations/page.tsx`
**Status:** ℹ️ ENHANCEMENT

**Issue:**
- With 50+ products, scrolling is tedious
- No search/filter capability

**Fix:** Add search input to filter products by name

---

### 10. **No Visual Indicator of Assigned Products**
**Location:** `apps/web_dashboard/app/(authenticated)/admin/stations/page.tsx`
**Status:** ℹ️ UX

**Issue:**
- Station list doesn't show how many products assigned
- Must open modal to see assignments

**Fix:** Add badge showing count: "📦 Products (5)"

---

### 11. **Socket.IO Connection Not Tested**
**Location:** Frontend KDS page
**Status:** ℹ️ TESTING NEEDED

**Issue:**
- Cannot verify Socket.IO connection without authentication
- No visible connection status indicator on KDS screens

**Fix:**
1. Add connection status dot (green=connected, red=disconnected)
2. Show reconnection attempts
3. Alert user if offline too long

---

### 12. **No Bulk Operations for Product Assignment**
**Location:** `apps/web_dashboard/app/(authenticated)/admin/stations/page.tsx`
**Status:** ℹ️ FEATURE REQUEST

**Issue:**
- Must assign products one station at a time
- No "assign by category" (all burgers → Grill)

**Fix:** Add bulk assignment feature

---

## ✅ Working Features (Verified)

1. ✅ Backend server starts successfully
2. ✅ Health check endpoints respond
3. ✅ Socket.IO server accessible
4. ✅ Database schema is correct
5. ✅ Station CRUD API exists
6. ✅ Product assignment API exists
7. ✅ Frontend builds without errors
8. ✅ TypeScript compilation clean

---

## 🧪 Testing Status

| Component | Status | Notes |
|-----------|--------|-------|
| Backend Health | ✅ PASS | HTTP 200 OK |
| API Health | ✅ PASS | HTTP 200 OK |
| Authentication | ❌ FAIL | Login returns error |
| Station List | ⏸️ BLOCKED | Needs auth |
| Product Assignment | ⏸️ BLOCKED | Needs auth |
| Order Creation | ⏸️ BLOCKED | Needs auth |
| Item Update | ⏸️ BLOCKED | Needs auth |
| Bump/Recall | ⏸️ BLOCKED | Needs auth |
| Socket.IO | ⚠️ PARTIAL | Server accessible, connection not tested |
| Frontend UI | ⏸️ BLOCKED | Cannot login |

---

## 🔧 Immediate Action Items

**Priority 1 (DO NOW):**
1. Fix authentication - verify database connection
2. Seed staff data if missing
3. Test login flow end-to-end

**Priority 2 (DO TODAY):**
4. Add station assignment to order creation
5. Emit Socket.IO events on order creation
6. Test full workflow: Create order → See on KDS TV

**Priority 3 (DO THIS WEEK):**
7. Add validation to product assignment UI
8. Standardize kdsStatus field usage
9. Improve error handling

---

## 📝 Test Commands

```bash
# 1. Check database connection
cd backend
npm run test-db  # If script exists

# 2. Seed database
npm run seed

# 3. Test login manually
curl -X POST http://localhost:7071/api/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"9606309213","pin":"@ccesseR831","outletId":"11111111-1111-1111-1111-111111111111"}'

# 4. Run full test suite
bash test-kds-system.sh
```

---

## 📊 Bug Statistics

- **Total Issues Found:** 12
- **Critical (Blockers):** 2
- **High Priority:** 2
- **Medium Priority:** 4
- **Low Priority:** 4
- **Working Features:** 8

**Overall System Status:** 🟡 **PARTIALLY FUNCTIONAL**

Most infrastructure is correct, but authentication must be fixed before any testing can proceed.
