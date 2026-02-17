/**
 * Offline Cache — IndexedDB-backed cache for settings, menu, and customers.
 *
 * Write-through on network success, read-fallback on network failure.
 * Uses the shared Dexie db instance from db.ts.
 */

import { db } from './db';
import type { OutletSettings } from './api';

// ---------------------------------------------------------------------------
// Settings cache
// ---------------------------------------------------------------------------

export async function cacheSettings(outletId: string, settings: OutletSettings): Promise<void> {
  try {
    await db.settingsCache.put({
      outletId,
      dataJson: JSON.stringify(settings),
      cachedAt: new Date(),
    });
  } catch {
    // IndexedDB may not be available (SSR)
  }
}

export async function getCachedSettings(outletId: string): Promise<OutletSettings | null> {
  try {
    const entry = await db.settingsCache.where('outletId').equals(outletId).first();
    if (entry) return JSON.parse(entry.dataJson) as OutletSettings;
  } catch {
    // IndexedDB may not be available
  }
  return null;
}

// ---------------------------------------------------------------------------
// Menu / product cache
// ---------------------------------------------------------------------------

export async function cacheProducts(outletId: string, products: unknown[]): Promise<void> {
  try {
    // Clear existing products for this outlet, then bulk-add
    await db.productCache.where('categoryId').startsWith('').delete(); // clear all
    const entries = products.map((p: any) => ({
      id: p.id || p.product_id,
      categoryId: p.category_id || p.categoryId || '',
      dataJson: JSON.stringify(p),
      cachedAt: new Date(),
    }));
    await db.productCache.bulkPut(entries);
  } catch {
    // Silently fail
  }
}

export async function getCachedProducts(): Promise<unknown[]> {
  try {
    const entries = await db.productCache.toArray();
    return entries.map((e) => JSON.parse(e.dataJson));
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Customer cache
// ---------------------------------------------------------------------------

export async function cacheCustomers(outletId: string, customers: unknown[]): Promise<void> {
  try {
    // Clear existing for this outlet
    await db.customerCache.where('outletId').equals(outletId).delete();
    const entries = customers.map((c: any) => ({
      id: c.customer_id || c.id,
      outletId,
      dataJson: JSON.stringify(c),
      cachedAt: new Date(),
    }));
    await db.customerCache.bulkPut(entries);
  } catch {
    // Silently fail
  }
}

export async function getCachedCustomers(outletId: string): Promise<unknown[]> {
  try {
    const entries = await db.customerCache.where('outletId').equals(outletId).toArray();
    return entries.map((e) => JSON.parse(e.dataJson));
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Pre-cache on login — call from auth flow
// ---------------------------------------------------------------------------

let refreshTimer: ReturnType<typeof setInterval> | null = null;

export function startOfflineCache(outletId: string, fetchFns: {
  fetchSettings: () => Promise<OutletSettings | null>;
  fetchProducts?: () => Promise<unknown[]>;
  fetchCustomers?: () => Promise<unknown[]>;
}): void {
  if (typeof window === 'undefined') return;

  // Initial cache
  refreshCache(outletId, fetchFns);

  // Refresh every 15 minutes
  refreshTimer = setInterval(() => {
    refreshCache(outletId, fetchFns);
  }, 15 * 60 * 1000);
}

export function stopOfflineCache(): void {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

async function refreshCache(outletId: string, fetchFns: {
  fetchSettings: () => Promise<OutletSettings | null>;
  fetchProducts?: () => Promise<unknown[]>;
  fetchCustomers?: () => Promise<unknown[]>;
}): Promise<void> {
  try {
    const settings = await fetchFns.fetchSettings();
    if (settings) await cacheSettings(outletId, settings);
  } catch { /* offline, keep existing cache */ }

  try {
    if (fetchFns.fetchProducts) {
      const products = await fetchFns.fetchProducts();
      if (products?.length) await cacheProducts(outletId, products);
    }
  } catch { /* offline */ }

  try {
    if (fetchFns.fetchCustomers) {
      const customers = await fetchFns.fetchCustomers();
      if (customers?.length) await cacheCustomers(outletId, customers);
    }
  } catch { /* offline */ }
}
