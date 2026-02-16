'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { dexieStorage } from './dexie-storage';
import type { Order, CreateOrderRequest } from '../api';

// ==========================================
// Order Store State
// ==========================================
export interface OrderState {
  // State
  lastOrder: any | null; // The most recent completed order (for receipt display)
  pendingOrder: CreateOrderRequest | null; // Order being processed
  isProcessing: boolean;
  error: string | null;

  // Offline queue
  offlineQueue: OfflineQueueEntry[];

  // Actions
  setLastOrder: (order: any | null) => void;
  setPendingOrder: (order: CreateOrderRequest | null) => void;
  setProcessing: (isProcessing: boolean) => void;
  setError: (error: string | null) => void;
  clearPending: () => void;

  // Offline queue actions
  addToOfflineQueue: (entry: OfflineQueueEntry) => void;
  removeFromOfflineQueue: (tempId: string) => void;
  updateOfflineEntry: (tempId: string, updates: Partial<OfflineQueueEntry>) => void;
}

export interface OfflineQueueEntry {
  tempId: string;
  order: CreateOrderRequest;
  status: 'pending' | 'syncing' | 'synced' | 'failed';
  createdAt: string; // ISO string
  retries: number;
  lastError?: string;
}

// ==========================================
// Store
// ==========================================
export const useOrderStore = create<OrderState>()(
  persist(
    (set) => ({
      // --- State ---
      lastOrder: null,
      pendingOrder: null,
      isProcessing: false,
      error: null,
      offlineQueue: [],

      // --- Actions ---
      setLastOrder: (lastOrder) => set({ lastOrder }),

      setPendingOrder: (pendingOrder) => set({ pendingOrder }),

      setProcessing: (isProcessing) => set({ isProcessing }),

      setError: (error) => set({ error }),

      clearPending: () =>
        set({
          pendingOrder: null,
          isProcessing: false,
          error: null,
        }),

      // --- Offline queue ---
      addToOfflineQueue: (entry) =>
        set((state) => ({
          offlineQueue: [...state.offlineQueue, entry],
        })),

      removeFromOfflineQueue: (tempId) =>
        set((state) => ({
          offlineQueue: state.offlineQueue.filter((e) => e.tempId !== tempId),
        })),

      updateOfflineEntry: (tempId, updates) =>
        set((state) => ({
          offlineQueue: state.offlineQueue.map((e) =>
            e.tempId === tempId ? { ...e, ...updates } : e
          ),
        })),
    }),
    {
      name: 'maa-pos-order',
      storage: createJSONStorage(() => dexieStorage),
      skipHydration: true,
      partialize: (state) => ({
        lastOrder: state.lastOrder,
        offlineQueue: state.offlineQueue,
      }),
    }
  )
);
