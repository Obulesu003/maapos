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

let cachedSettings: PaymentSettings | null = null;
let cacheOutletId: string | null = null;

export function usePaymentSettings() {
  const [settings, setSettings] = useState<PaymentSettings>(cachedSettings || DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(!cachedSettings);

  useEffect(() => {
    const userStr = typeof window !== 'undefined' ? localStorage.getItem('maa_user') : null;
    const user = userStr ? JSON.parse(userStr) : {};
    const outletId = user.outletId || 'default-outlet-id';

    // Return cached if same outlet
    if (cachedSettings && cacheOutletId === outletId) {
      setSettings(cachedSettings);
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function fetch() {
      try {
        const data = await getPaymentSettings(outletId);
        if (!cancelled) {
          if (data) {
            cachedSettings = data;
            cacheOutletId = outletId;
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

    fetch();
    return () => { cancelled = true; };
  }, []);

  return { settings, loading };
}
