'use client';

import { useState, useEffect } from 'react';
import { getPaymentSettings, PaymentSettings } from './api';

const DEFAULT_SETTINGS: PaymentSettings = {
  outlet_id: '',
  upi_enabled: true,
  upi_address: 'paytm.s1zbjqx@pty',
  upi_merchant_name: 'Urban Feast',
  razorpay_enabled: true,
  razorpay_key_id: '',
};

/** Per-outlet cache to prevent cross-outlet cache poisoning. */
const settingsCache = new Map<string, PaymentSettings>();

export function usePaymentSettings() {
  const [settings, setSettings] = useState<PaymentSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const userStr = typeof window !== 'undefined' ? localStorage.getItem('maa_user') : null;
    const user = userStr ? JSON.parse(userStr) : {};
    const outletId = user.outletId || 'default-outlet-id';

    // Return cached if same outlet
    const cached = settingsCache.get(outletId);
    if (cached) {
      setSettings(cached);
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function fetchSettings() {
      try {
        const data = await getPaymentSettings(outletId);
        if (!cancelled) {
          if (data) {
            settingsCache.set(outletId, data);
            setSettings(data);
          } else {
            // No row in DB — use defaults
            setSettings(DEFAULT_SETTINGS);
          }
        }
      } catch (err) {
        console.error('[usePaymentSettings] Failed to fetch:', err);
        // Keep defaults on error
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchSettings();
    return () => { cancelled = true; };
  }, []);

  return { settings, loading };
}
