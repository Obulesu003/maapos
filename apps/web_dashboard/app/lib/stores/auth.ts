'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { dexieStorage } from './dexie-storage';
import type { User } from '../api';

// ==========================================
// Auth Store State
// ==========================================
export interface AuthState {
  // State
  user: User | null;
  outletId: string | null;
  isAuthenticated: boolean;
  lastActiveAt: string | null; // ISO datetime

  // Actions
  setUser: (user: User) => void;
  logout: () => void;
  updateLastActive: () => void;
  setOutletId: (outletId: string) => void;
}

// ==========================================
// Store
// ==========================================
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      // --- State ---
      user: null,
      outletId: null,
      isAuthenticated: false,
      lastActiveAt: null,

      // --- Actions ---
      setUser: (user) =>
        set({
          user,
          outletId: user.outletId,
          isAuthenticated: true,
          lastActiveAt: new Date().toISOString(),
        }),

      logout: () =>
        set({
          user: null,
          outletId: null,
          isAuthenticated: false,
          lastActiveAt: null,
        }),

      updateLastActive: () =>
        set({ lastActiveAt: new Date().toISOString() }),

      setOutletId: (outletId) => set({ outletId }),
    }),
    {
      name: 'maa-pos-auth',
      storage: createJSONStorage(() => dexieStorage),
      skipHydration: true,
      partialize: (state) => ({
        user: state.user,
        outletId: state.outletId,
        isAuthenticated: state.isAuthenticated,
        lastActiveAt: state.lastActiveAt,
      }),
    }
  )
);
