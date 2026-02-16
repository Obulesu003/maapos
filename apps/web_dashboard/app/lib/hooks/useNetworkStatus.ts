/**
 * useNetworkStatus Hook
 *
 * Provides reactive network status, last sync time, and offline queue length
 * for any component that needs to display connectivity information.
 *
 * SSR-safe: returns sensible defaults during server render.
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  subscribe,
  getState,
  getQueueLength,
  type OfflineQueueState,
} from '../stores/offline-queue';

export interface NetworkStatus {
  /** Whether the device appears to be online. */
  isOnline: boolean;
  /** Timestamp of the last successful sync, or null if never synced. */
  lastSyncAt: Date | null;
  /** Number of pending (un-synced) items in the offline queue. */
  queueLength: number;
  /** Overall sync engine status. */
  syncStatus: OfflineQueueState['syncStatus'];
}

/**
 * React hook that subscribes to the offline queue store and
 * browser online/offline events.
 */
export function useNetworkStatus(): NetworkStatus {
  const [status, setStatus] = useState<NetworkStatus>(() => {
    // SSR-safe initial state
    if (typeof window === 'undefined') {
      return {
        isOnline: true,
        lastSyncAt: null,
        queueLength: 0,
        syncStatus: 'idle',
      };
    }
    const s = getState();
    return {
      isOnline: s.isOnline,
      lastSyncAt: s.lastSyncAt,
      queueLength: getQueueLength(),
      syncStatus: s.syncStatus,
    };
  });

  const handleStoreChange = useCallback((newState: OfflineQueueState) => {
    setStatus({
      isOnline: newState.isOnline,
      lastSyncAt: newState.lastSyncAt,
      queueLength: newState.queue.filter(
        (a) => a.status === 'pending' || a.status === 'failed',
      ).length,
      syncStatus: newState.syncStatus,
    });
  }, []);

  useEffect(() => {
    // Subscribe to store changes
    const unsubscribe = subscribe(handleStoreChange);

    // Also listen to native browser events as a fast path
    const onOnline = () =>
      setStatus((prev) => ({ ...prev, isOnline: true }));
    const onOffline = () =>
      setStatus((prev) => ({ ...prev, isOnline: false }));

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    // Sync initial state from store (in case it was initialized before mount)
    const current = getState();
    handleStoreChange(current);

    return () => {
      unsubscribe();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [handleStoreChange]);

  return status;
}
