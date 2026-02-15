'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { dexieStorage } from './dexie-storage';
import type { Customer, Table, Modifier } from '../api';

// ==========================================
// Cart Item type — mirrors the CartItem from page.tsx
// ==========================================
export interface CartItem {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  saleUnit?: 'pack' | 'piece';
  unitName?: string;
  piecesPerPack?: number;
  modifiers?: Modifier[];
  notes?: string;
  categoryName?: string; // For night surge eligibility check
  nightSurcharge?: number; // Fixed surcharge per unit
}

export interface Discount {
  type: 'percentage' | 'fixed';
  value: number;
}

// ==========================================
// Cart Store State
// ==========================================
export interface CartState {
  // State
  items: CartItem[];
  orderType: 'dine_in' | 'takeaway' | 'delivery';
  selectedTable: Table | null;
  selectedCustomer: Customer | null;
  discount: Discount | null;
  isNightTime: boolean;

  // Actions — cart items
  addItem: (item: CartItem) => void;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  incrementItem: (itemId: string) => void;
  decrementItem: (itemId: string) => void;
  updateItemUnit: (itemId: string, saleUnit: 'pack' | 'piece', unitPrice: number) => void;

  // Actions — order context
  setOrderType: (type: 'dine_in' | 'takeaway' | 'delivery') => void;
  setTable: (table: Table | null) => void;
  setCustomer: (customer: Customer | null) => void;
  setDiscount: (discount: Discount | null) => void;
  setNightTime: (isNight: boolean) => void;

  // Actions — cart-level
  clear: () => void;

  // Computed helpers (pure functions that derive from state)
  getItemCount: () => number;
  getProductQuantity: (productId: string) => number;
}

// ==========================================
// Initial / default state
// ==========================================
const initialState = {
  items: [] as CartItem[],
  orderType: 'dine_in' as const,
  selectedTable: null as Table | null,
  selectedCustomer: null as Customer | null,
  discount: null as Discount | null,
  isNightTime: false,
};

// ==========================================
// Store
// ==========================================
export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      // --- State ---
      ...initialState,

      // --- Item actions ---
      addItem: (item) =>
        set((state) => {
          // Check for existing item with same productId + saleUnit + unitName + modifiers
          const existing = state.items.find(
            (i) =>
              i.productId === item.productId &&
              i.saleUnit === item.saleUnit &&
              i.unitName === item.unitName &&
              JSON.stringify(i.modifiers) === JSON.stringify(item.modifiers)
          );

          if (existing) {
            return {
              items: state.items.map((i) =>
                i.id === existing.id
                  ? { ...i, quantity: i.quantity + item.quantity }
                  : i
              ),
            };
          }

          return { items: [...state.items, item] };
        }),

      removeItem: (itemId) =>
        set((state) => ({
          items: state.items.filter((i) => i.id !== itemId),
        })),

      updateQuantity: (itemId, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return { items: state.items.filter((i) => i.id !== itemId) };
          }
          return {
            items: state.items.map((i) =>
              i.id === itemId ? { ...i, quantity } : i
            ),
          };
        }),

      incrementItem: (itemId) =>
        set((state) => ({
          items: state.items.map((i) =>
            i.id === itemId ? { ...i, quantity: i.quantity + 1 } : i
          ),
        })),

      decrementItem: (itemId) =>
        set((state) => {
          const item = state.items.find((i) => i.id === itemId);
          if (!item) return state;
          if (item.quantity <= 1) {
            return { items: state.items.filter((i) => i.id !== itemId) };
          }
          return {
            items: state.items.map((i) =>
              i.id === itemId ? { ...i, quantity: i.quantity - 1 } : i
            ),
          };
        }),

      updateItemUnit: (itemId, saleUnit, unitPrice) =>
        set((state) => ({
          items: state.items.map((i) =>
            i.id === itemId ? { ...i, saleUnit, unitPrice } : i
          ),
        })),

      // --- Order context actions ---
      setOrderType: (orderType) => set({ orderType }),
      setTable: (selectedTable) => set({ selectedTable }),
      setCustomer: (selectedCustomer) => set({ selectedCustomer }),
      setDiscount: (discount) => set({ discount }),
      setNightTime: (isNightTime) => set({ isNightTime }),

      // --- Cart-level actions ---
      clear: () =>
        set({
          items: [],
          selectedTable: null,
          selectedCustomer: null,
          discount: null,
        }),

      // --- Computed helpers ---
      getItemCount: () =>
        get().items.reduce((sum, i) => sum + i.quantity, 0),

      getProductQuantity: (productId) =>
        get()
          .items.filter((i) => i.productId === productId)
          .reduce((sum, i) => sum + i.quantity, 0),
    }),
    {
      name: 'maa-pos-cart',
      storage: createJSONStorage(() => dexieStorage),
      // Skip hydration on the server to avoid SSR issues
      skipHydration: true,
      // Only persist the data fields, not the action functions
      partialize: (state) => ({
        items: state.items,
        orderType: state.orderType,
        selectedTable: state.selectedTable,
        selectedCustomer: state.selectedCustomer,
        discount: state.discount,
        isNightTime: state.isNightTime,
      }),
    }
  )
);
