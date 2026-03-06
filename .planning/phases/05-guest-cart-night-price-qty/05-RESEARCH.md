# Phase 5: Guest Cart Fixes + Category Night Price + Min/Max Qty Management - Research

**Researched:** 2026-03-06T11:42:16Z
**Domain:** React state management (localStorage cart), Supabase DB schema migrations, Next.js admin UI patterns
**Confidence:** HIGH

---

## Summary

Phase 5 has three distinct sub-domains: (1) fixing the guest cart's item removal and quantity update bugs, (2) adding category-level night price surcharge configuration, and (3) splitting the single `min_order_qty` field into four fields (guest min, guest max, POS min, POS max).

The guest cart is currently managed entirely in `guest/menu/page.tsx` state with localStorage persistence under the key `guest_cart`. The logic to update quantities and remove items already exists in `handleUpdateQuantity` in that file. However the **cart page** (`guest/cart/page.tsx`) has **no controls** to modify quantities or remove items — it is read-only. This is the root cause of the user-reported bugs. The cart page also shows items as static display rows with no + / - buttons, so users cannot change quantities once they navigate to checkout.

The current night pricing is implemented per-product as a fixed rupee amount (`night_surcharge_rs` column on products table). The POS calculates this in `calculateTotals()` by summing `item.nightSurcharge * item.quantity` for all cart items when `isNightTime` is true. There is no category-level surcharge percentage — it is all per-product fixed amounts. The user wants to move to a per-category percentage surcharge configured from admin UI.

The DB has a single `min_order_qty` (integer, DEFAULT 1) on the `products` table added in migration `20260306000001_add_min_order_qty.sql`. There is no `max_order_qty`, no guest-specific min/max, and no POS-specific min/max. The `categories` table has no qty or surcharge columns at all — it only has `id, name, icon, sort_order, is_active`.

**Primary recommendation:** Three separate plans — (1) fix cart page to add qty controls + clear-after-order, (2) add category night_surcharge_pct column + admin category management UI + apply in POS calculateTotals, (3) add guest_min_qty / guest_max_qty / pos_min_qty / pos_max_qty to products table + enforcement in both POS and guest checkout.

---

## Phase Requirements

<phase_requirements>

| ID | Description | Research Support |
|----|-------------|-----------------|
| CART-01 | Guest cart items can be removed from the cart page | Cart page renders items read-only; needs + / - / remove buttons wired to localStorage updates |
| CART-02 | Guest cart quantity can be adjusted from the cart page | Same as CART-01; `handleUpdateQuantity` pattern from menu page can be replicated on cart page |
| CART-03 | Cart localStorage clears correctly after order submit and on explicit clear | `localStorage.removeItem('guest_cart')` already called on `submitOrder` success; bug is the cart page doesn't re-sync state after local mutations |
| NIGHT-CAT-01 | Admin can configure a night surcharge % per category | DB migration needed: `night_surcharge_pct NUMERIC(5,2) DEFAULT 0` on `categories` table |
| NIGHT-CAT-02 | Night surcharge % is applied to all products in that category during night hours | POS `calculateTotals` must look up category surcharge pct and apply to item subtotal |
| NIGHT-CAT-03 | Admin UI for category night surcharge % configuration | New section in Settings or admin categories page |
| QTY-01 | Products have separate guest menu min and max order qty | DB migration: add `guest_min_qty`, `guest_max_qty` to products |
| QTY-02 | Products have separate POS min and max order qty | DB migration: add `pos_min_qty`, `pos_max_qty` to products (rename current `min_order_qty` to `pos_min_qty` or add alongside) |
| QTY-03 | Category-level default qty limits for guest and POS | DB migration: add `default_guest_min_qty`, `default_guest_max_qty`, `default_pos_min_qty`, `default_pos_max_qty` to categories |

</phase_requirements>

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| React useState | (Next.js 14) | Local component state for cart on cart page | Already used throughout guest cart and menu pages |
| localStorage | Browser API | Persistence of guest cart under key `guest_cart` | Already established in this codebase |
| Supabase JS | ^2.x | DB reads/writes for category surcharge and qty fields | Project's existing DB client |
| Tailwind CSS | ^3.x | Styling for new UI controls | Already used for all components |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| framer-motion | Already installed | Animate qty control appearance/disappearance on cart page | Already used in GuestMenuGrid |
| lucide-react | Already installed | Plus, Minus, Trash2 icons for cart controls | Already used across all pages |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Adding qty controls directly to cart page | Extract shared CartItem component | Shared component is cleaner long-term but adds scope; simpler to inline in cart page for this fix |
| Per-category surcharge pct | Per-product surcharge pct (existing) | Per-category is admin-friendly; per-product is more granular but tedious to set |

---

## Architecture Patterns

### Existing Guest Cart State Flow

```
guest/menu/page.tsx
  ├── cart: any[]  (React state)
  ├── updateCart(newCart)  → setCart + setCartCount + localStorage.setItem('guest_cart', ...)
  ├── handleAddToCart(product, variant)  → pushes item to cart
  └── handleUpdateQuantity(productId, variant, delta)
        → splice (remove if qty<=0) or update qty
        → calls updateCart()

guest/cart/page.tsx
  ├── cart: any[]  (React state, loaded from localStorage on mount)
  ├── NO updateCart / handleUpdateQuantity functions
  ├── cart rendered as STATIC display rows (no + / - buttons)
  └── submitOrder() → localStorage.removeItem('guest_cart') on success
```

The bug: cart page loads from localStorage on mount but has no way to mutate that state. No remove or update functions exist. The `cart` state on the cart page is never written back to localStorage after the initial load.

### Fix Pattern: Add Cart Mutation to Cart Page

Add these functions to `guest/cart/page.tsx`:

```typescript
// Source: pattern from guest/menu/page.tsx handleUpdateQuantity
const updateCart = (newCart: any[]) => {
  setCart(newCart);
  localStorage.setItem('guest_cart', JSON.stringify(newCart));
};

const handleUpdateQuantity = (index: number, delta: number) => {
  const current = [...cart];
  current[index].quantity = Math.max(0, current[index].quantity + delta);
  if (current[index].quantity === 0) {
    current.splice(index, 1);
  }
  updateCart(current);
};

const handleRemove = (index: number) => {
  const current = cart.filter((_, i) => i !== index);
  updateCart(current);
};
```

Replace the static item rows with interactive rows that show + / - / remove controls.

### Night Pricing: Current vs Target

**Current implementation (products table, per-product fixed Rs):**
```typescript
// In pos/page.tsx calculateTotals()
if ((item as any).nightSurcharge) {
  itemSurge += ((item as any).nightSurcharge * item.quantity);
}
// nightSurcharge is a fixed Rs amount per item, NOT a percentage
```

**Target implementation (categories table, per-category %):**
```typescript
// New logic needed in calculateTotals() for POS
if (isNightTime && item.categoryId) {
  const cat = categories.find(c => c.id === item.categoryId);
  if (cat?.nightSurchargePct && cat.nightSurchargePct > 0) {
    itemSurge += (item.unitPrice * item.quantity * cat.nightSurchargePct / 100);
  }
}
// Also apply in guest cart if night pricing should apply to guests
```

**Guest cart night pricing:** Currently no night pricing is applied in guest checkout at all. The `cartTotal` in `guest/cart/page.tsx` is a simple `sum(unitPrice * quantity)` with no night surcharge. Decision needed: should night surcharge also apply to guest orders? Research suggests yes if the requirement says "applied only during night hours" — but the guest cart page currently has no `isNightTime` check.

### Qty Limits: Current vs Target

**Current DB column:** `products.min_order_qty INTEGER NOT NULL DEFAULT 1`

**Current enforcement:**
- Guest menu (`menu/page.tsx`): `handleAddToCart` uses `product.minOrderQty || 1` as initial qty and minimum increment floor
- POS (`pos/page.tsx`): `addItemToCartState` checks `minQty = product.minOrderQty || 1`, shows toast, sets effectiveQty = max(qty, minQty)
- No max qty enforcement exists anywhere

**Target schema additions:**
```sql
-- On products table
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS guest_min_qty integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS guest_max_qty integer,  -- NULL = no limit
  ADD COLUMN IF NOT EXISTS pos_min_qty integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS pos_max_qty integer;  -- NULL = no limit

-- Strategy: Keep min_order_qty for backward compatibility OR migrate data
-- Recommendation: Add new columns, deprecate min_order_qty (or leave it as-is and add new ones)

-- On categories table
ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS default_guest_min_qty integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS default_guest_max_qty integer,
  ADD COLUMN IF NOT EXISTS default_pos_min_qty integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS default_pos_max_qty integer,
  ADD COLUMN IF NOT EXISTS night_surcharge_pct NUMERIC(5,2) NOT NULL DEFAULT 0;
```

### Admin UI Location: Category Management

The Settings page has tabs: `general | pos | integrations | branding | printers`. None of these have category configuration. The existing `getCategories()` / `updateCategory()` API functions in `api.ts` can be extended.

**Recommended location:** New tab in Settings page called "Categories" OR a dedicated admin page at `/admin/categories`. Given the existing pattern of tabs in settings, adding a "Categories" tab is the least friction approach.

**Category management UI needs:**
1. List all categories (including inactive ones for admin)
2. Per-category: night surcharge % input
3. Per-category: default guest min/max qty inputs
4. Per-category: default POS min/max qty inputs
5. Save button per row or global save

### Product Modal Additions

The `ProductModal` (in admin/inventory or wherever products are managed) needs new fields:
- Guest min qty (number input, default inherited from category)
- Guest max qty (number input, optional)
- POS min qty (number input, default inherited from category)
- POS max qty (number input, optional)

### Anti-Patterns to Avoid

- **Do not use category name string matching for night pricing.** Current POS code has a dead comment about checking `catName.includes('cigarette')` — this pattern breaks when categories are renamed. Use the new `night_surcharge_pct` column instead.
- **Do not keep the old `nightSurcharge` (fixed Rs per product) and add category pct simultaneously** without a clear migration plan — double-counting risk.
- **Do not compute night pricing at the cart item level in the DB.** Keep computation client-side in `calculateTotals()`, sourced from loaded category data.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Cart item editing UI on cart page | Custom drag-and-drop or swipe-to-delete | Simple +/- buttons + trash icon (same as GuestMenuGrid pattern) | Swipe is complex, + / - already works in menu grid |
| Category data fetching | New API endpoint | Extend existing `getCategories()` to select the new columns | Already wired throughout the app |
| Night time detection on guest cart | New time-check interval | Read `isNightTime` from env vars or a simple inline check | POS already has this pattern; guest cart can mirror it |

---

## Common Pitfalls

### Pitfall 1: Cart Page State Not Written Back to localStorage
**What goes wrong:** Developer adds qty controls to cart page but updates `cart` React state without calling `localStorage.setItem`. User goes back to menu page and sees old quantities.
**Why it happens:** The cart page's `setCart()` call updates UI but doesn't sync localStorage. Menu page reads from localStorage on mount.
**How to avoid:** Every mutation function on the cart page MUST call `localStorage.setItem('guest_cart', JSON.stringify(newCart))` after updating state.
**Warning signs:** Cart count badge on menu page shows different number from cart page after edits.

### Pitfall 2: Cart Page Shows Empty After Qty Edit
**What goes wrong:** After removing all items via qty controls, cart page briefly shows empty state, then if user presses back the menu shows old items.
**Why it happens:** localStorage is cleared but re-navigation to menu re-reads old state from a cached variable.
**How to avoid:** When cart becomes empty via user action (not order submit), navigate back to menu automatically, and rely on menu page's `useEffect` to read from localStorage (which is now empty).

### Pitfall 3: Category Night Surcharge and Per-Product nightSurcharge Double Counting
**What goes wrong:** Both `product.nightSurcharge` (existing fixed Rs) and new `category.nightSurchargePct` are applied in `calculateTotals()`.
**Why it happens:** Old code path not removed when adding category-level logic.
**How to avoid:** When implementing category-level surcharge, explicitly skip or set to zero the per-product `nightSurcharge` logic for affected categories. Document the deprecation.

### Pitfall 4: getCategories() Not Returning New Columns
**What goes wrong:** After DB migration adds new columns to categories, the `getCategories()` function uses `select('*')` but the mapped output only extracts known fields — new columns are silently dropped.
**Why it happens:** `api.ts getCategories()` maps specific fields: `id, name, icon, sort_order, is_active`. New DB columns are present but not added to the mapped interface.
**How to avoid:** Update the `Category` interface and the mapping in `getCategories()` to include all new columns.

### Pitfall 5: Guest Menu Min Qty vs POS Min Qty Column Naming Confusion
**What goes wrong:** `min_order_qty` (old) vs `guest_min_qty` / `pos_min_qty` (new) creates ambiguity. POS code still reads `product.minOrderQty` (old field) but should read `product.posMinQty`.
**Why it happens:** Old field mapped at `minOrderQty: p.min_order_qty || 1` in `getProducts()` — if new column is `pos_min_qty`, the frontend field name must change.
**How to avoid:** Migrate data from `min_order_qty` to `pos_min_qty` in the migration, then drop/ignore `min_order_qty`. Update all frontend mapping and enforcement callsites.

---

## Code Examples

### Existing cart item addition in menu page
```typescript
// Source: guest/menu/page.tsx lines 99-125
const handleAddToCart = (product: Product, variant: 'pack' | 'piece' = 'pack') => {
    const minQty = product.minOrderQty || 1;
    // ... builds cart item with quantity: minQty
};
```

### Existing qty update pattern in menu page
```typescript
// Source: guest/menu/page.tsx lines 127-144
const handleUpdateQuantity = (productId: string, variant: string, delta: number) => {
    const currentCart = [...cart];
    const index = currentCart.findIndex(...)
    if (index >= 0) {
        const newQty = currentCart[index].quantity + delta;
        const itemMinQty = prod?.minOrderQty || 1;
        if (newQty <= 0) {
            currentCart.splice(index, 1); // Remove if 0
        } else {
            currentCart[index].quantity = Math.max(newQty, itemMinQty);
        }
        updateCart(currentCart); // writes to localStorage
    }
};
```

### Existing night surge calculation in POS
```typescript
// Source: pos/page.tsx lines 298-311
let nightSurge = 0;
if (isNightTime) {
  nightSurge = cart.reduce((sum, item) => {
    if ((item as any).nightSurcharge) {
      itemSurge += ((item as any).nightSurcharge * item.quantity);
    }
    return sum + itemSurge;
  }, 0);
}
// NOTE: nightSurcharge is a fixed Rs per unit on the product, not a percentage
```

### Existing updateCategory in api.ts
```typescript
// Source: api.ts lines 587-596
export async function updateCategory(id: string, data: { name?: string; sortOrder?: number; isActive?: boolean }) {
  const updates: any = {};
  if (data.name) updates.name = data.name;
  if (data.sortOrder !== undefined) updates.sort_order = data.sortOrder;
  if (data.isActive !== undefined) updates.is_active = data.isActive;
  const { data: res, error } = await supabase.from('categories').update(updates).eq('id', id).select().single();
  // ...
}
// Must be extended to accept nightSurchargePct, defaultGuestMinQty, etc.
```

### Existing min_order_qty migration (baseline)
```sql
-- Source: supabase/migrations/20260306000001_add_min_order_qty.sql
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS min_order_qty integer NOT NULL DEFAULT 1;
```

### Category interface (current)
```typescript
// Source: api.ts line 2500
export interface Category { id: string; name: string; sortOrder?: number; isActive?: boolean; }
// Missing: nightSurchargePct, defaultGuestMinQty, defaultGuestMaxQty, defaultPosMinQty, defaultPosMaxQty
```

### Product interface (current)
```typescript
// Source: api.ts lines 2481-2498
export interface Product {
  // ...
  minOrderQty?: number; // Minimum quantity per add-to-cart action (default 1)
  // Missing: guestMinQty, guestMaxQty, posMinQty, posMaxQty
}
```

---

## State of the Art

| Old Approach | Current Approach | Impact |
|--------------|------------------|--------|
| Hardcoded 20% night surcharge (Phase 2 removed this) | Per-product fixed Rs `night_surcharge_rs` | More precise but still admin-tedious to set per product |
| Single `min_order_qty` | Same (Phase 2 added it) | Works for POS; guest uses same field |
| Guest cart page: read-only item display | Same (still read-only) | Users cannot adjust after navigating to cart |

**Deprecated/outdated items to watch:**
- The `night_surcharge_rs` field name is misleading — it is mapped as `nightSurcharge` in TypeScript. Despite the name `_rs` (rupees), it is treated as a per-unit fixed Rs surcharge. Phase 5 adds a category-level `night_surcharge_pct` (percentage) which is conceptually different.
- The comment in `calculateTotals()` about `catName.includes('cigarette')` is a dead code path — that condition exists but `itemSurge` from it is never added. Only the `nightSurcharge` fixed-amount path is live.

---

## Open Questions

1. **Should night pricing apply to guest orders?**
   - What we know: Night time is detected in POS via env vars `NEXT_PUBLIC_NIGHT_START_HOUR` / `NEXT_PUBLIC_NIGHT_END_HOUR`. Guest cart has no such check.
   - What's unclear: Whether the user wants night surcharge on guest orders at all, or only POS.
   - Recommendation: Default YES (apply to guest orders too) since the guest cart eventually creates the same order type. Guest cart page needs to add `isNightTime` detection using the same env vars.

2. **Backward compatibility: what happens to `min_order_qty` column?**
   - What we know: Column added in `20260306000001_add_min_order_qty.sql`. Used in POS and guest menu for enforcement.
   - What's unclear: Whether to rename it to `pos_min_qty` (breaking change) or keep it and add new columns alongside.
   - Recommendation: Keep `min_order_qty` to avoid touching existing POS enforcement. Add `pos_max_qty`, `guest_min_qty`, `guest_max_qty` as new columns. In the UI, treat `pos_min_qty` as the canonical name for the existing `min_order_qty` (rename only in UI labels, not DB yet).

3. **Where does category management UI live?**
   - What we know: Settings page has 5 tabs (general, pos, integrations, branding, printers). No categories tab exists.
   - What's unclear: Whether to add a 6th "Categories" tab to Settings or create a standalone admin page.
   - Recommendation: Add a "Categories" tab to Settings page (same pattern as notification contacts in Integrations tab). This is the least code and the user already navigates to Settings for configuration.

---

## Sources

### Primary (HIGH confidence)
- `apps/web_dashboard/app/guest/menu/page.tsx` — full cart state logic, localStorage key `guest_cart`, updateCart/handleAddToCart/handleUpdateQuantity functions
- `apps/web_dashboard/app/guest/cart/page.tsx` — full cart page, confirmed no qty mutation functions
- `apps/web_dashboard/app/guest/menu/components/GuestMenuGrid.tsx` — UI pattern for + / - controls
- `apps/web_dashboard/app/(authenticated)/pos/page.tsx` — calculateTotals() night surge logic, min qty enforcement
- `apps/web_dashboard/app/lib/api.ts` — Product/Category interfaces, getCategories(), updateCategory(), getProducts() mapping
- `apps/web_dashboard/app/lib/stores/cart.ts` — Zustand POS cart (shows how POS does it; guest does NOT use Zustand)
- `apps/web_dashboard/app/(authenticated)/admin/settings/page.tsx` — tab structure, notification contacts pattern
- `supabase/migrations/20260306000001_add_min_order_qty.sql` — existing `min_order_qty` column (integer, DEFAULT 1)
- `supabase/migrations/20260306700000_payment_settings_razorpay_columns.sql` — most recent migration pattern

### Secondary (MEDIUM confidence)
- `supabase/functions/products/index.ts` (grep results) — confirms `night_surcharge_rs` is the DB column name
- `supabase/functions/inventory/index.ts` (grep results) — same column used in inventory context

---

## Metadata

**Confidence breakdown:**
- Guest cart bugs: HIGH — direct code inspection confirms the bugs; fix pattern is clear
- Night pricing current state: HIGH — code read confirms fixed Rs per product, no category % exists
- DB schema current state: HIGH — migration files and api.ts mapping confirm column names
- Night pricing target design: MEDIUM — concept is clear but exact UX (where to show surcharge to guest) needs planning decision
- Qty columns design: MEDIUM — strategy for `min_order_qty` backward compat needs planner decision

**Research date:** 2026-03-06
**Valid until:** 2026-04-06 (stable schema, no fast-moving deps)

---

## Summary of Required Changes by Plan

### Plan 5-01: Guest Cart Page Fixes (CART-01, CART-02, CART-03)
- `guest/cart/page.tsx`: add `updateCart()`, `handleUpdateQuantity(index, delta)`, `handleRemove(index)` functions
- Replace static cart item rows with interactive rows showing Minus / quantity / Plus / Trash buttons
- Ensure `localStorage.setItem('guest_cart', ...)` is called on every mutation
- The `localStorage.removeItem('guest_cart')` on successful order submit is already present — no change needed there
- No DB migration needed

### Plan 5-02: Category Night Surcharge % (NIGHT-CAT-01, NIGHT-CAT-02, NIGHT-CAT-03)
- DB migration: `ALTER TABLE categories ADD COLUMN night_surcharge_pct NUMERIC(5,2) NOT NULL DEFAULT 0`
- `api.ts`: update `Category` interface, `getCategories()` mapping, `updateCategory()` to accept `nightSurchargePct`
- `pos/page.tsx calculateTotals()`: switch from per-product `nightSurcharge` fixed Rs to per-category `nightSurchargePct` percentage calculation using loaded `categories` state
- Guest cart: add `isNightTime` detection, apply category night surcharge pct to `cartTotal`
- Admin Settings "Categories" tab: list categories, per-row `nightSurchargePct` number input, save button

### Plan 5-03: Min/Max Qty Management (QTY-01, QTY-02, QTY-03)
- DB migration on products: add `guest_min_qty`, `guest_max_qty`, `pos_max_qty` columns (keep `min_order_qty` as `pos_min_qty` equivalent, or rename)
- DB migration on categories: add `default_guest_min_qty`, `default_guest_max_qty`, `default_pos_min_qty`, `default_pos_max_qty`
- `api.ts`: update `Product` and `Category` interfaces, update `getProducts()` and `getCategories()` mappings
- ProductModal (admin): add 4 qty fields
- Category admin UI: add 4 default qty fields per category
- `guest/menu/page.tsx handleAddToCart/handleUpdateQuantity`: use `guest_min_qty`, `guest_max_qty` instead of `minOrderQty`
- `pos/page.tsx addItemToCartState`: use `pos_min_qty`, `pos_max_qty` for enforcement
