---
stream: Core Store Infrastructure & Persistence Layer
agent: store-specialist
started: 2026-02-15T18:11:54Z
status: completed
---

## Completed
- Installed zustand and dexie dependencies
- Created Dexie IndexedDB database schema (`app/lib/db.ts`)
  - Tables: cart, offlineOrders, productCache, sessions
- Created custom Zustand-to-Dexie storage adapter (`app/lib/stores/dexie-storage.ts`)
  - Bridges Zustand persist middleware to IndexedDB via Dexie sessions table
  - SSR-safe with silent error handling
- Created Cart Store (`app/lib/stores/cart.ts`)
  - State: items, orderType, selectedTable, selectedCustomer, discount, isNightTime
  - Actions: addItem, removeItem, updateQuantity, increment/decrement, updateItemUnit
  - Context actions: setOrderType, setTable, setCustomer, setDiscount, setNightTime
  - Computed: getItemCount, getProductQuantity
  - Persisted to IndexedDB with skipHydration for SSR safety
- Created Order Store (`app/lib/stores/order.ts`)
  - State: lastOrder, pendingOrder, isProcessing, error, offlineQueue
  - Actions: setLastOrder, setPendingOrder, setProcessing, clearPending
  - Offline queue: addToOfflineQueue, removeFromOfflineQueue, updateOfflineEntry
- Created Customer Store (`app/lib/stores/customer.ts`)
  - State: selectedCustomer, recentCustomers, searchQuery
  - Actions: selectCustomer, clearCustomer, setSearchQuery, addToRecent, clearRecent
  - Keeps last 10 recent customers persisted
- Created Auth Store (`app/lib/stores/auth.ts`)
  - State: user, outletId, isAuthenticated, lastActiveAt
  - Actions: setUser, logout, updateLastActive, setOutletId
- Created barrel export (`app/lib/stores/index.ts`)

## Working On
- Nothing (stream complete)

## Blocked
- None

## Notes for Stream B
- All stores use `skipHydration: true` — Stream B must call `.persist.rehydrate()` in a client-side useEffect or layout
- CartItem type in cart store matches the page.tsx CartItem shape
- Types imported from existing `app/lib/api.ts` where possible
