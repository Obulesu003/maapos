/**
 * Custom Zustand persist storage adapter backed by Dexie (IndexedDB).
 *
 * Zustand's persist middleware expects a synchronous-looking StorageValue API
 * with getItem / setItem / removeItem that can return Promises. We bridge
 * this to a single Dexie table (`sessions`) keyed by a string key.
 *
 * This avoids localStorage size limits and keeps data in IndexedDB alongside
 * the rest of the POS offline data.
 */

import type { StateStorage } from 'zustand/middleware';
import { db } from '../db';

export const dexieStorage: StateStorage = {
  async getItem(name: string): Promise<string | null> {
    try {
      const entry = await db.sessions.where('key').equals(name).first();
      return entry?.valueJson ?? null;
    } catch {
      // IndexedDB may not be available during SSR or in some environments
      return null;
    }
  },

  async setItem(name: string, value: string): Promise<void> {
    try {
      const existing = await db.sessions.where('key').equals(name).first();
      if (existing) {
        await db.sessions.update(existing.id!, {
          valueJson: value,
          updatedAt: new Date(),
        });
      } else {
        await db.sessions.add({
          key: name,
          valueJson: value,
          updatedAt: new Date(),
        });
      }
    } catch {
      // Silently fail during SSR
    }
  },

  async removeItem(name: string): Promise<void> {
    try {
      await db.sessions.where('key').equals(name).delete();
    } catch {
      // Silently fail during SSR
    }
  },
};
