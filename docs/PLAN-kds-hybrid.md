# Project Plan: KDS Hybrid Routing (Category + Product Override)

**Goal**: Implement a robust KDS routing system where Menu Categories have default Kitchen Stations, but individual Products can override this (e.g., a "Grilled Salad" in "Salad" category goes to Grill).

## Phase 1: Database & API
- [ ] **Verify Schema**: Confirm `product_stations` table exists and is usable for overrides.
- [ ] **Data Fetching Strategy**:
    - In `getKdsOrders`, fetch `product_stations` mapping.
    - Logic: `ItemStation = ProductStationOverride ?? CategoryDefaultStation`.
    - If `ProductStationOverride` is present, it takes precedence.
    - Support multi-station routing if `product_stations` allows multiple rows per product (e.g., Combo Meal → Grill + Fryer).

## Phase 2: Station Management UI
- [ ] **Station Manager Page** (`/admin/stations`):
    - List/Add/Edit/Delete Kitchen Stations.
    - **Category Routing**: Assign default stations to Categories here.

## Phase 3: Product Override UI
- [ ] **Product Editor** (`/admin/menu-manager`):
    - Add "Kitchen Station Override" selector to the Product Edit modal.
    - Options: "Default (Use Category)", "Grill", "Fryer", etc.
    - Support multi-select if we want advanced multi-station routing (Option C capabilities within Option B).

## Phase 4: KDS Display Logic
- [ ] **Update `getKdsOrders`**:
    - Join `product_stations` (or fetch accurately).
    - Apply override logic.
    - Ensure "Combo" items appear on ALL assigned stations if multiple are selected.

## Phase 5: Verification
- [ ] **Test Default**: Add "Burger" to "Burgers" category (mapped to Grill). Check KDS Grill.
- [ ] **Test Override**: Edit "Grilled Salad" (in Salad category), set override to "Grill". Check KDS Grill (should appear) and KDS Salad (should NOT appear).
- [ ] **Test Multi (Optional)**: If implemented, checking a Combo appearing on multiple screens.
