/**
 * MAA POS Zustand Stores — Barrel Export
 *
 * All stores use Dexie-backed IndexedDB persistence via custom storage adapter.
 * Stores are created with `skipHydration: true` for SSR safety in Next.js.
 *
 * Usage in client components:
 *   import { useCartStore, useOrderStore } from '@/app/lib/stores';
 *
 * Hydration (call once in a top-level client layout or provider):
 *   useCartStore.persist.rehydrate();
 *   useOrderStore.persist.rehydrate();
 *   useCustomerStore.persist.rehydrate();
 *   useAuthStore.persist.rehydrate();
 */

// Cart: items, order type, table, customer, discount, night-time flag
export { useCartStore } from './cart';
export type { CartItem, Discount, CartState } from './cart';

// Order: last order, pending order, offline queue
export { useOrderStore } from './order';
export type { OrderState, OfflineQueueEntry } from './order';

// Customer: selected customer, recent customers, search
export { useCustomerStore } from './customer';
export type { CustomerState } from './customer';

// Auth: user session, outlet, authentication status
export { useAuthStore } from './auth';
export type { AuthState } from './auth';
