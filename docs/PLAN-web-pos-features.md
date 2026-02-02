# Web POS Full Feature Parity Plan

> **Goal**: Add all mobile POS features to the web dashboard for Admin and Waiter users
> **Deadline**: TODAY (2026-01-28)
> **Parity**: 100% with mobile app
> **UI**: Responsive (desktop-optimized, works on tablet)

---

## Overview

The MAA POS mobile app has comprehensive restaurant management features that need to be replicated in the web dashboard. This enables restaurant staff to use either platform interchangeably.

### Project Type
**WEB** - Next.js App Router with TypeScript

### Target Users
- **Admin**: Full access to all features
- **Waiter**: Billing, tables, orders, customer management

---

## Success Criteria

| Criteria | Metric |
|----------|--------|
| Feature Parity | 100% of mobile features available on web |
| Responsive | Works on 1024px+ screens |
| API Reuse | Uses existing backend APIs |
| Build | `npm run build` passes |
| Auth | Role-based access (Admin vs Waiter) |

---

## Tech Stack

| Layer | Technology | Rationale |
|-------|------------|-----------|
| Framework | Next.js 14 (App Router) | Already in use |
| Styling | Tailwind CSS | Already configured |
| State | React Context + SWR | Simple, efficient |
| Icons | Lucide React | Already in use |
| API | Existing Azure Functions | Backend ready |
| Auth | JWT (existing) | Already implemented |

---

## Feature Gap Analysis

### Mobile Features to Port

| Priority | Feature | Mobile Files | Web Status | Complexity |
|----------|---------|-------------|------------|------------|
| P0 | **Billing/POS** | 12 files | ❌ Missing | HIGH |
| P0 | **Table Management** | 4 files | ❌ Missing | MEDIUM |
| P1 | **Kitchen Display (KDS)** | 4 files | ❌ Missing | MEDIUM |
| P1 | **Admin Dashboard** | 9 files | ❌ Missing | HIGH |
| P2 | **Aggregator Orders** | 1 file | ❌ Missing | LOW |
| P2 | **Auth Enhancements** | 3 files | Partial | LOW |

---

## File Structure

```
apps/web_dashboard/app/
├── pos/                          # NEW - Billing/POS module
│   ├── page.tsx                  # Main POS screen
│   ├── components/
│   │   ├── MenuGrid.tsx          # Product grid with categories
│   │   ├── Cart.tsx              # Order cart sidebar
│   │   ├── CartItem.tsx          # Individual cart item
│   │   ├── CategoryTabs.tsx      # Category filter
│   │   ├── ProductCard.tsx       # Product display card
│   │   ├── OrderSummary.tsx      # Totals, taxes, discounts
│   │   ├── PaymentPanel.tsx      # Payment method selection
│   │   └── dialogs/
│   │       ├── DiscountDialog.tsx
│   │       ├── SplitBillDialog.tsx
│   │       ├── CustomerSearchDialog.tsx
│   │       ├── CustomizationDialog.tsx
│   │       ├── HeldOrdersDialog.tsx
│   │       ├── VoidDialog.tsx
│   │       └── ComboDialog.tsx
│   └── hooks/
│       ├── useCart.ts            # Cart state management
│       ├── useProducts.ts        # Product fetching
│       └── useOrders.ts          # Order creation
│
├── tables/                       # NEW - Table management
│   ├── page.tsx                  # Table grid/floor plan
│   ├── components/
│   │   ├── FloorPlan.tsx         # Visual floor layout
│   │   ├── TableCard.tsx         # Individual table
│   │   ├── TableStatusBadge.tsx  # Status indicator
│   │   └── dialogs/
│   │       ├── MergeDialog.tsx
│   │       └── TransferDialog.tsx
│   └── hooks/
│       └── useTables.ts
│
├── kds/                          # NEW - Kitchen Display
│   ├── page.tsx                  # KDS main view
│   ├── components/
│   │   ├── OrderCard.tsx         # Kitchen order card
│   │   ├── StationTabs.tsx       # Filter by station
│   │   ├── OrderTimer.tsx        # Time tracking
│   │   └── MultiStationView.tsx  # Split view
│   └── hooks/
│       └── useKdsOrders.ts       # WebSocket + polling
│
├── admin/                        # NEW - Admin functions
│   ├── page.tsx                  # Admin dashboard
│   ├── menu-manager/
│   │   └── page.tsx              # Menu CRUD
│   ├── stock-manager/
│   │   └── page.tsx              # Stock levels
│   ├── staff-manager/
│   │   └── page.tsx              # Staff CRUD (exists partially)
│   ├── shifts/
│   │   └── page.tsx              # Shift management
│   ├── wastage/
│   │   └── page.tsx              # Wastage logging
│   ├── purchase-orders/
│   │   └── page.tsx              # PO management
│   ├── customers/
│   │   └── page.tsx              # Customer list
│   └── settings/
│       └── page.tsx              # Outlet settings
│
├── aggregator/                   # NEW - Aggregator orders
│   └── page.tsx                  # Swiggy/Zomato orders
│
├── components/                   # ENHANCE - Shared components
│   ├── Sidebar.tsx               # ADD new nav items
│   ├── RoleGuard.tsx             # NEW - Role-based access
│   └── ...existing
│
└── utils/
    ├── api.ts                    # ENHANCE - Add new endpoints
    └── auth.ts                   # ENHANCE - Role checking
```

---

## Task Breakdown

### Phase 1: Foundation (30 min)
> Shared infrastructure for all new features

#### Task 1.1: API Client Enhancement
- **Agent**: `frontend-specialist`
- **Skill**: `api-patterns`
- **INPUT**: Existing `utils/api.ts`
- **OUTPUT**: Enhanced API client with all endpoints
- **VERIFY**: All API calls work (products, tables, orders, KDS)

```typescript
// Endpoints to add:
GET  /getProducts
GET  /getTables
POST /createOrder
GET  /getKdsOrders
GET  /getCustomers
POST /saveCustomer
```

- [ ] Add `getProducts()` - fetch menu items
- [ ] Add `getTables()` - fetch table status
- [ ] Add `createOrder()` - submit orders
- [ ] Add `getKdsOrders()` - kitchen queue
- [ ] Add customer endpoints

#### Task 1.2: Role Guard Component
- **Agent**: `frontend-specialist`
- **Skill**: `react-patterns`
- **INPUT**: User role from auth context
- **OUTPUT**: `RoleGuard.tsx` component
- **VERIFY**: Admin sees all, Waiter sees limited

- [ ] Create `RoleGuard` wrapper component
- [ ] Define role permissions map
- [ ] Integrate with existing auth context

#### Task 1.3: Sidebar Navigation Update
- **Agent**: `frontend-specialist`
- **Skill**: `frontend-design`
- **INPUT**: Existing `Sidebar.tsx`
- **OUTPUT**: Updated sidebar with new modules
- **VERIFY**: All new routes accessible

- [ ] Add POS link
- [ ] Add Tables link
- [ ] Add KDS link (kitchen role)
- [ ] Add Admin section (admin role)
- [ ] Add Aggregator link

---

### Phase 2: POS/Billing Module (2 hours)
> Core order-taking functionality

#### Task 2.1: POS Page Layout
- **Agent**: `frontend-specialist`
- **Skill**: `frontend-design`
- **INPUT**: Mobile `billing_screen.dart`
- **OUTPUT**: `pos/page.tsx` with 3-column layout
- **VERIFY**: Responsive layout renders

- [ ] Create page with split layout (menu | cart | actions)
- [ ] Add header with order type selector
- [ ] Add customer display area

#### Task 2.2: Menu Grid Component
- **Agent**: `frontend-specialist`
- **Skill**: `react-patterns`
- **INPUT**: Products API
- **OUTPUT**: `MenuGrid.tsx` with categories
- **VERIFY**: Products load and display

- [ ] Category tabs (horizontal scroll)
- [ ] Product grid (responsive columns)
- [ ] Product cards with image, name, price
- [ ] Click to add to cart
- [ ] Search/filter functionality

#### Task 2.3: Cart Component
- **Agent**: `frontend-specialist`
- **Skill**: `react-patterns`
- **INPUT**: Cart state
- **OUTPUT**: `Cart.tsx` with items and totals
- **VERIFY**: Add/remove/update quantities work

- [ ] Cart item list with quantity controls
- [ ] Price calculations (subtotal, tax, discount, total)
- [ ] Remove item button
- [ ] Clear cart button
- [ ] Customer info display

#### Task 2.4: Order Actions
- **Agent**: `frontend-specialist`
- **Skill**: `react-patterns`
- **INPUT**: Order state
- **OUTPUT**: Action buttons and handlers
- **VERIFY**: Orders submit to backend

- [ ] Hold Order button
- [ ] Discount button → DiscountDialog
- [ ] Split Bill button → SplitBillDialog
- [ ] Print KOT button
- [ ] Settle/Pay button → PaymentPanel
- [ ] Void button → VoidDialog

#### Task 2.5: Dialogs
- **Agent**: `frontend-specialist`
- **Skill**: `frontend-design`
- **INPUT**: Mobile dialog files
- **OUTPUT**: Web dialog components
- **VERIFY**: Each dialog opens and functions

- [ ] `DiscountDialog` - % or fixed discount
- [ ] `SplitBillDialog` - divide by seats/items
- [ ] `CustomerSearchDialog` - find/add customer
- [ ] `CustomizationDialog` - modifiers
- [ ] `HeldOrdersDialog` - resume held orders
- [ ] `VoidDialog` - void with reason
- [ ] `ComboDialog` - combo selection

---

### Phase 3: Table Management (1 hour)

#### Task 3.1: Tables Page
- **Agent**: `frontend-specialist`
- **Skill**: `frontend-design`
- **INPUT**: Mobile `tables_screen.dart`
- **OUTPUT**: `tables/page.tsx`
- **VERIFY**: Tables display with status

- [ ] Grid view of tables
- [ ] Status colors (free=green, occupied=red, reserved=yellow)
- [ ] Click to select for new order
- [ ] Quick actions menu

#### Task 3.2: Table Components
- **Agent**: `frontend-specialist`
- **Skill**: `react-patterns`
- **INPUT**: Table data
- **OUTPUT**: Table UI components
- **VERIFY**: Interactions work

- [ ] `TableCard` - individual table display
- [ ] `FloorPlan` - visual layout (optional)
- [ ] `TableStatusBadge` - status indicator
- [ ] `MergeDialog` - combine tables
- [ ] `TransferDialog` - move order

---

### Phase 4: Kitchen Display System (1 hour)

#### Task 4.1: KDS Page
- **Agent**: `frontend-specialist`
- **Skill**: `frontend-design`
- **INPUT**: Mobile `kds_screen.dart`
- **OUTPUT**: `kds/page.tsx`
- **VERIFY**: Orders display in queue

- [ ] Order cards in columns by status
- [ ] Station filter tabs (Hot, Cold, Bar)
- [ ] Auto-refresh (polling or WebSocket)
- [ ] Bump button to complete items

#### Task 4.2: KDS Components
- **Agent**: `frontend-specialist`
- **Skill**: `react-patterns`
- **INPUT**: KDS order data
- **OUTPUT**: KDS UI components
- **VERIFY**: Kitchen workflow works

- [ ] `OrderCard` - items, table, time
- [ ] `OrderTimer` - elapsed time (color coding)
- [ ] `StationTabs` - filter by kitchen station
- [ ] `MultiStationView` - split screen option

---

### Phase 5: Admin Module (1.5 hours)

#### Task 5.1: Admin Dashboard
- **Agent**: `frontend-specialist`
- **Skill**: `frontend-design`
- **INPUT**: Mobile `admin_dashboard.dart`
- **OUTPUT**: `admin/page.tsx`
- **VERIFY**: Dashboard with quick stats

- [ ] Summary cards (today's sales, orders, revenue)
- [ ] Quick links to sub-modules
- [ ] Role check (admin only)

#### Task 5.2: Menu Manager
- **Agent**: `frontend-specialist`
- **Skill**: `react-patterns`
- **INPUT**: Products API
- **OUTPUT**: `admin/menu-manager/page.tsx`
- **VERIFY**: CRUD operations work

- [ ] Product list with search
- [ ] Add/Edit product form
- [ ] Toggle availability
- [ ] Category management

#### Task 5.3: Stock Manager
- **Agent**: `frontend-specialist`
- **Skill**: `react-patterns`
- **INPUT**: Inventory API
- **OUTPUT**: `admin/stock-manager/page.tsx`
- **VERIFY**: Stock levels update

- [ ] Ingredient list with stock levels
- [ ] Low stock alerts
- [ ] Stock adjustment form

#### Task 5.4: Staff Manager
- **Agent**: `frontend-specialist`
- **Skill**: `react-patterns`
- **INPUT**: Existing staff page
- **OUTPUT**: Enhanced `admin/staff-manager/page.tsx`
- **VERIFY**: Staff CRUD works

- [ ] Enhance existing staff list
- [ ] Add/Edit staff form
- [ ] Role assignment
- [ ] PIN management

#### Task 5.5: Shift Management
- **Agent**: `frontend-specialist`
- **Skill**: `react-patterns`
- **INPUT**: Shift API
- **OUTPUT**: `admin/shifts/page.tsx`
- **VERIFY**: Shifts create/close

- [ ] Active shifts display
- [ ] Open shift button
- [ ] Close shift with summary
- [ ] Shift history

#### Task 5.6: Wastage Logging
- **Agent**: `frontend-specialist`
- **Skill**: `react-patterns`
- **INPUT**: Wastage model
- **OUTPUT**: `admin/wastage/page.tsx`
- **VERIFY**: Wastage records save

- [ ] Wastage entry form
- [ ] Reason selection
- [ ] History list

#### Task 5.7: Purchase Orders
- **Agent**: `frontend-specialist`
- **Skill**: `react-patterns`
- **INPUT**: PO model
- **OUTPUT**: `admin/purchase-orders/page.tsx`
- **VERIFY**: POs create/update

- [ ] PO list
- [ ] Create PO form
- [ ] Receive goods workflow

#### Task 5.8: Customer List
- **Agent**: `frontend-specialist`
- **Skill**: `react-patterns`
- **INPUT**: Customer API
- **OUTPUT**: `admin/customers/page.tsx`
- **VERIFY**: Customer list displays

- [ ] Customer search
- [ ] Customer details view
- [ ] Loyalty points display

#### Task 5.9: Settings
- **Agent**: `frontend-specialist`
- **Skill**: `react-patterns`
- **INPUT**: Settings model
- **OUTPUT**: `admin/settings/page.tsx`
- **VERIFY**: Settings save

- [ ] Outlet settings form
- [ ] Tax configuration
- [ ] Printer settings
- [ ] Appearance options

---

### Phase 6: Aggregator Orders (30 min)

#### Task 6.1: Aggregator Page
- **Agent**: `frontend-specialist`
- **Skill**: `react-patterns`
- **INPUT**: Aggregator API
- **OUTPUT**: `aggregator/page.tsx`
- **VERIFY**: External orders display

- [ ] Pending orders list
- [ ] Accept/Reject buttons
- [ ] Order details modal
- [ ] Mark as prepared

---

### Phase X: Verification

> 🔴 **MANDATORY**: Run all checks before marking complete

#### Automated Checks
```powershell
# Build verification
cd apps/web_dashboard
npm run build

# Lint check
npm run lint
```

#### Manual Verification
- [ ] POS: Can create order, apply discount, settle
- [ ] Tables: Status updates, merge/transfer works
- [ ] KDS: Orders appear, can bump items
- [ ] Admin: All sub-modules accessible
- [ ] Aggregator: Orders load
- [ ] Role Guard: Waiter can't access admin
- [ ] Responsive: Works on 1024px+ screens

#### Rule Compliance
- [ ] No purple/violet colors used
- [ ] No generic template layouts
- [ ] Responsive design implemented

---

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| Time pressure (TODAY deadline) | Parallel development, minimal dialogs first |
| API gaps | Use existing endpoints, mock if needed |
| Complex dialogs | Implement basic versions, enhance later |
| WebSocket for KDS | Use polling fallback |

---

## Implementation Order (Optimized for Speed)

```mermaid
graph LR
    A[Phase 1: Foundation] --> B[Phase 2: POS]
    A --> C[Phase 3: Tables]
    B --> D[Phase 4: KDS]
    C --> D
    A --> E[Phase 5: Admin]
    A --> F[Phase 6: Aggregator]
    D --> G[Phase X: Verify]
    E --> G
    F --> G
```

**Parallel Execution**:
- Tasks 1.1, 1.2, 1.3 can run simultaneously
- Phase 2-6 can be partially parallelized
- Admin sub-modules are independent

---

## Agent Assignments

| Phase | Primary Agent | Skills |
|-------|---------------|--------|
| 1 | `frontend-specialist` | `api-patterns`, `react-patterns` |
| 2-6 | `frontend-specialist` | `frontend-design`, `react-patterns` |
| X | `security-auditor` | `vulnerability-scanner` |

---

## Notes

> [!WARNING]
> **Aggressive Timeline**: This is a large scope for a single day. Focus on core functionality first:
> 1. POS (billing) - CRITICAL
> 2. Tables - HIGH
> 3. KDS - HIGH
> 4. Admin (basic) - MEDIUM
> 5. Aggregator - LOW

> [!TIP]
> Reuse mobile app logic patterns. The Flutter code provides clear business logic that can be translated to TypeScript.
