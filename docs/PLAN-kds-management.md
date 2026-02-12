# Project Plan: KDS Management System

**Goal**: Implement a comprehensive KDS Management System in the Admin Panel to manage Kitchen Stations and route Menu Categories to them.

## Phase 1: API & Data Layer
- [ ] **Update Category Interface**: Add `kitchenStationId` to `Category` interface in `api.ts`.
- [ ] **Enhance `getCategories`**: Modify `getCategories` function in `api.ts` to fetch and map `kitchen_station_id`.
- [ ] **Add Station Management API**: Implement `getKitchenStations`, `createStation`, `updateStation`, `deleteStation` in `api.ts` (if not fully exposed/working).
- [ ] **Add Routing API**: Implement `updateCategoryStation(categoryId, stationId)` in `api.ts`.

## Phase 2: Admin UI Implementation
- [ ] **Create Station Manager Component**: Build `KitchenStationManager` to list, add, edit, and delete kitchen stations (Grilled, Fryer, etc.).
    - Fields: Name, Emoji, Target TAT.
- [ ] **Create Routing Manager Component**: Build `CategoryRoutingManager` to list categories and assign them to stations via dropdown.
    - specialized "No Station" option for non-kitchen items (e.g., Cigarettes).
- [ ] **Assemble Admin Page**: Create `apps/web_dashboard/app/(authenticated)/admin/stations/page.tsx` integrating both components.

## Phase 3: Integration & Polish
- [ ] **Sidebar Navigation**: Ensure "Stations" link in Admin Sidebar points to `/admin/stations`.
- [ ] **Role Validation**: Ensure only Admins/Managers can access this page.

## Phase 4: Verification
- [ ] **Test Station CRUD**: Create a new station "Dessert", edit it, delete it.
- [ ] **Test Routing**: Move "Mojitos" from "Drinks" to "Dessert" station.
- [ ] **Verify on KDS**: Check that "Mojitos" now appear under "Dessert" tab on KDS display.
