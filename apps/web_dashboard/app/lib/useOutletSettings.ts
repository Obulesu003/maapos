'use client';

import { useState, useEffect } from 'react';
import { getOutletSettings, OutletSettings } from './api';
import { cacheSettings, getCachedSettings } from './offline-cache';

const DEFAULT_SETTINGS: OutletSettings = {
  id: '',
  name: 'Restaurant',
  address: '',
  phone: '',
  email: '',
  gstNumber: '',
  fssaiNumber: '',
  logoUrl: '',
  orderFormat: '#{SEQ}',
  socialLinks: {},
  operatingHours: {},
  taxRate: 5,
  serviceChargeRate: 0,
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  printerEnabled: false,
  kdsEnabled: false,
  aggregatorEnabled: false,
  menuLinkUrl: '',
  khataSettings: { defaultCreditLimit: 5000, overdueDays: 7, autoRemind: false },
};

/** Per-outlet cache to prevent cross-outlet cache poisoning. */
const settingsCache = new Map<string, OutletSettings>();

/** Clear cached settings so next useOutletSettings() call fetches fresh data. */
export function invalidateOutletSettings(outletId?: string) {
  if (outletId) {
    settingsCache.delete(outletId);
  } else {
    settingsCache.clear();
  }
}

export function useOutletSettings() {
  const [settings, setSettings] = useState<OutletSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const userStr = typeof window !== 'undefined' ? localStorage.getItem('maa_user') : null;
    const user = userStr ? JSON.parse(userStr) : {};
    const outletId = user.outletId || 'default-outlet-id';

    const cached = settingsCache.get(outletId);
    if (cached) {
      setSettings(cached);
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function fetchSettings() {
      try {
        const data = await getOutletSettings(outletId);
        if (!cancelled) {
          if (data) {
            settingsCache.set(outletId, data);
            setSettings(data);
            // Write-through to IndexedDB for offline access
            cacheSettings(outletId, data).catch(() => {});
          } else {
            setSettings(DEFAULT_SETTINGS);
          }
        }
      } catch (err) {
        console.error('[useOutletSettings] Failed to fetch:', err);
        // Fallback to IndexedDB cache when offline
        if (!cancelled) {
          try {
            const cached = await getCachedSettings(outletId);
            if (cached) {
              settingsCache.set(outletId, cached);
              setSettings(cached);
            }
          } catch { /* IndexedDB unavailable */ }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchSettings();
    return () => { cancelled = true; };
  }, []);

  return { settings, loading };
}
