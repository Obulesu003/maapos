/**
 * Offline Sync Engine
 *
 * Processes the offline queue in FIFO order with exponential backoff.
 * Listens to online/offline events and a periodic health-check to
 * detect network availability.
 */

import { createOrder } from './api';
import type { CreateOrderRequest } from './api';
import {
  getState,
  subscribe,
  updateActionStatus,
  setSyncStatus,
  setLastSyncAt,
  setOnlineStatus,
  removeFromQueue,
  type QueuedAction,
} from './stores/offline-queue';

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

const BACKOFF_BASE_MS = 1000;
const BACKOFF_MAX_MS = 30_000;
const HEALTH_CHECK_INTERVAL_MS = 30_000;
const HEALTH_CHECK_URL = '/api/health';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

/** Calculate exponential backoff delay: 1s, 2s, 4s, 8s, 16s capped at 30s. */
function backoffDelay(retries: number): number {
  const delay = BACKOFF_BASE_MS * Math.pow(2, retries);
  return Math.min(delay, BACKOFF_MAX_MS);
}

/** Wait for the given number of milliseconds. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------
// Processing queue items
// ---------------------------------------------------------------------------

async function processAction(action: QueuedAction): Promise<boolean> {
  switch (action.type) {
    case 'CREATE_ORDER': {
      const payload = action.payload as CreateOrderRequest;
      const result = await createOrder(payload);
      if (result.success) {
        updateActionStatus(action.tempId, {
          status: 'synced',
          serverId: result.orderId,
        });
        return true;
      }
      throw new Error('Order creation returned failure');
    }

    case 'HOLD_ORDER': {
      // Hold orders are stored locally; sync is a no-op for now.
      // When a hold-order API exists, call it here.
      updateActionStatus(action.tempId, { status: 'synced' });
      return true;
    }

    case 'UPDATE_CUSTOMER': {
      // Placeholder for customer update sync.
      updateActionStatus(action.tempId, { status: 'synced' });
      return true;
    }

    default:
      console.warn(`[SyncEngine] Unknown action type: ${action.type}`);
      updateActionStatus(action.tempId, {
        status: 'failed',
        lastError: `Unknown action type: ${action.type}`,
      });
      return false;
  }
}

// ---------------------------------------------------------------------------
// Queue processor (FIFO, one at a time)
// ---------------------------------------------------------------------------

let isProcessing = false;

export async function processQueue(): Promise<void> {
  if (isProcessing) return;
  const { isOnline, queue } = getState();
  if (!isOnline) {
    setSyncStatus('offline');
    return;
  }

  const pending = queue.filter(
    (a) => a.status === 'pending' || a.status === 'failed',
  );

  if (pending.length === 0) {
    setSyncStatus('idle');
    return;
  }

  isProcessing = true;
  setSyncStatus('syncing');

  for (const action of pending) {
    // Re-check online status before each item
    if (!getState().isOnline) {
      setSyncStatus('offline');
      break;
    }

    // Skip items that have exceeded max retries
    if (action.retries >= action.maxRetries) {
      updateActionStatus(action.tempId, {
        status: 'failed',
        lastError: `Max retries (${action.maxRetries}) exceeded`,
      });
      continue;
    }

    // Apply backoff if this is a retry
    if (action.retries > 0) {
      const delay = backoffDelay(action.retries);
      console.log(
        `[SyncEngine] Backing off ${delay}ms for ${action.tempId} (retry ${action.retries})`,
      );
      await sleep(delay);
    }

    updateActionStatus(action.tempId, { status: 'syncing' });

    try {
      await processAction(action);
      setLastSyncAt(new Date());
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[SyncEngine] Failed to process ${action.tempId}:`, message);
      updateActionStatus(action.tempId, {
        status: 'failed',
        retries: action.retries + 1,
        lastError: message,
      });
    }
  }

  // Determine final status
  const updatedState = getState();
  const stillPending = updatedState.queue.some(
    (a) => a.status === 'pending' || (a.status === 'failed' && a.retries < a.maxRetries),
  );
  setSyncStatus(stillPending ? 'error' : 'idle');

  // Clean up synced items older than 5 minutes
  const fiveMinAgo = Date.now() - 5 * 60 * 1000;
  updatedState.queue
    .filter((a) => a.status === 'synced' && a.createdAt < fiveMinAgo)
    .forEach((a) => removeFromQueue(a.tempId));

  isProcessing = false;
}

// ---------------------------------------------------------------------------
// Health check (periodic ping)
// ---------------------------------------------------------------------------

let healthCheckTimer: ReturnType<typeof setInterval> | null = null;

async function healthCheck(): Promise<void> {
  if (!isBrowser()) return;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(HEALTH_CHECK_URL, {
      method: 'HEAD',
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (res.ok) {
      setOnlineStatus(true);
    } else {
      setOnlineStatus(false);
    }
  } catch {
    setOnlineStatus(false);
  }
}

// ---------------------------------------------------------------------------
// Network event listeners
// ---------------------------------------------------------------------------

function handleOnline(): void {
  console.log('[SyncEngine] Network: online');
  setOnlineStatus(true);
  // Auto-start queue processing on reconnect
  processQueue().catch((err) =>
    console.error('[SyncEngine] processQueue error:', err),
  );
}

function handleOffline(): void {
  console.log('[SyncEngine] Network: offline');
  setOnlineStatus(false);
}

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

let storeUnsubscribe: (() => void) | null = null;

/**
 * Start the sync engine.
 * Call once on app initialisation (client-side only).
 */
export function startSyncEngine(): void {
  if (!isBrowser()) return;

  // Listen for browser online/offline events
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  // Periodic health check every 30s
  healthCheckTimer = setInterval(() => {
    healthCheck().catch(() => {});
  }, HEALTH_CHECK_INTERVAL_MS);

  // When new items are enqueued and we're online, kick off processing
  storeUnsubscribe = subscribe((newState) => {
    if (
      newState.isOnline &&
      newState.syncStatus !== 'syncing' &&
      newState.queue.some((a) => a.status === 'pending')
    ) {
      processQueue().catch((err) =>
        console.error('[SyncEngine] Auto-process error:', err),
      );
    }
  });

  // Initial processing attempt
  processQueue().catch((err) =>
    console.error('[SyncEngine] Initial processQueue error:', err),
  );
}

/**
 * Stop the sync engine and clean up listeners.
 */
export function stopSyncEngine(): void {
  if (!isBrowser()) return;

  window.removeEventListener('online', handleOnline);
  window.removeEventListener('offline', handleOffline);

  if (healthCheckTimer) {
    clearInterval(healthCheckTimer);
    healthCheckTimer = null;
  }

  if (storeUnsubscribe) {
    storeUnsubscribe();
    storeUnsubscribe = null;
  }
}
