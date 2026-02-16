'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { dexieStorage } from './dexie-storage';
import type { Customer } from '../api';

// ==========================================
// Customer Store State
// ==========================================
export interface CustomerState {
  // State
  selectedCustomer: Customer | null;
  recentCustomers: Customer[];
  searchQuery: string;

  // Actions
  selectCustomer: (customer: Customer) => void;
  clearCustomer: () => void;
  setSearchQuery: (query: string) => void;
  addToRecent: (customer: Customer) => void;
  clearRecent: () => void;
}

const MAX_RECENT_CUSTOMERS = 10;

// ==========================================
// Store
// ==========================================
export const useCustomerStore = create<CustomerState>()(
  persist(
    (set) => ({
      // --- State ---
      selectedCustomer: null,
      recentCustomers: [],
      searchQuery: '',

      // --- Actions ---
      selectCustomer: (customer) =>
        set((state) => {
          // Also add to recent when selecting
          const filtered = state.recentCustomers.filter(
            (c) => c.id !== customer.id
          );
          const recentCustomers = [customer, ...filtered].slice(
            0,
            MAX_RECENT_CUSTOMERS
          );
          return { selectedCustomer: customer, recentCustomers };
        }),

      clearCustomer: () => set({ selectedCustomer: null }),

      setSearchQuery: (searchQuery) => set({ searchQuery }),

      addToRecent: (customer) =>
        set((state) => {
          const filtered = state.recentCustomers.filter(
            (c) => c.id !== customer.id
          );
          return {
            recentCustomers: [customer, ...filtered].slice(
              0,
              MAX_RECENT_CUSTOMERS
            ),
          };
        }),

      clearRecent: () => set({ recentCustomers: [] }),
    }),
    {
      name: 'maa-pos-customer',
      storage: createJSONStorage(() => dexieStorage),
      skipHydration: true,
      partialize: (state) => ({
        selectedCustomer: state.selectedCustomer,
        recentCustomers: state.recentCustomers,
      }),
    }
  )
);
