/**
 * Offline Queue Store
 *
 * Manages a queue of actions to be synced when the device comes back online.
 * Persists to IndexedDB via the shared Dexie db instance (created by Stream B).
 * Works in SSR context by guarding browser-only APIs.
 */

import type { CreateOrderRequest } from '../api';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type OfflineActionType = 'CREATE_ORDER' | 'HOLD_ORDER' | 'UPDATE_CUSTOMER';

export interface QueuedAction {
  tempId: string;
  type: OfflineActionType;
  payload: CreateOrderRequest | Record<string, unknown>;
  createdAt: number;
  status: 'pending' | 'syncing' | 'synced' | 'failed';
  retries: number;
  maxRetries: number;
  lastError?: string;
  /** Server-assigned ID after successful sync */
  serverId?: string;
}

export interface OfflineQueueState {
  queue: QueuedAction[];
  isOnline: boolean;
  lastSyncAt: Date | null;
  syncStatus: 'idle' | 'syncing' | 'error' | 'offline';
}

type Listener = (state: OfflineQueueState) => void;

// ---------------------------------------------------------------------------
// ID generation (crypto.randomUUID with fallback)
// ---------------------------------------------------------------------------

function generateTempId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `temp_${crypto.randomUUID()}`;
  }
  // Fallback for older browsers
  return `temp_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

// ---------------------------------------------------------------------------
// IndexedDB persistence helpers (direct IDB, no Dexie dependency)
// Uses the same database that Stream B's db.ts creates via Dexie.
// We open the DB read/write on the 'offlineOrders' object store.
// If the DB or store doesn't exist yet we create it ourselves so the
// queue works independently.
// ---------------------------------------------------------------------------

const IDB_NAME = 'maa-pos-db';
const IDB_STORE = 'offlineOrders';
const IDB_VERSION = 1;

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isBrowser()) {
      reject(new Error('IndexedDB not available in SSR'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'tempId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function persistQueue(queue: QueuedAction[]): Promise<void> {
  if (!isBrowser()) return;
  try {
    const db = await openDb();
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    store.clear();
    for (const item of queue) {
      store.put(item);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (err) {
    console.error('[OfflineQueue] Failed to persist queue:', err);
  }
}

async function loadQueue(): Promise<QueuedAction[]> {
  if (!isBrowser()) return [];
  try {
    const db = await openDb();
    const tx = db.transaction(IDB_STORE, 'readonly');
    const store = tx.objectStore(IDB_STORE);
    const req = store.getAll();
    const result = await new Promise<QueuedAction[]>((resolve, reject) => {
      req.onsuccess = () => resolve(req.result as QueuedAction[]);
      req.onerror = () => reject(req.error);
    });
    db.close();
    // Return sorted by createdAt (FIFO)
    return result.sort((a, b) => a.createdAt - b.createdAt);
  } catch (err) {
    console.error('[OfflineQueue] Failed to load queue:', err);
    return [];
  }
}

// ---------------------------------------------------------------------------
// Store implementation (singleton, pub/sub)
// ---------------------------------------------------------------------------

let state: OfflineQueueState = {
  queue: [],
  isOnline: isBrowser() ? navigator.onLine : true,
  lastSyncAt: null,
  syncStatus: 'idle',
};

const listeners = new Set<Listener>();

function notify(): void {
  const snapshot = { ...state };
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch (e) {
      console.error('[OfflineQueue] Listener error:', e);
    }
  });
}

function setState(partial: Partial<OfflineQueueState>): void {
  state = { ...state, ...partial };
  notify();
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Subscribe to state changes. Returns an unsubscribe function. */
export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Get the current state snapshot (non-reactive). */
export function getState(): OfflineQueueState {
  return { ...state };
}

/**
 * Enqueue an action for offline sync.
 * Returns the generated temporary ID.
 */
export function enqueue(
  type: OfflineActionType,
  payload: CreateOrderRequest | Record<string, unknown>,
  maxRetries = 5,
): string {
  const tempId = generateTempId();
  const action: QueuedAction = {
    tempId,
    type,
    payload,
    createdAt: Date.now(),
    status: 'pending',
    retries: 0,
    maxRetries,
  };
  const newQueue = [...state.queue, action];
  setState({ queue: newQueue });
  persistQueue(newQueue).catch(() => {});
  return tempId;
}

/** Remove an item from the queue by tempId. */
export function removeFromQueue(tempId: string): void {
  const newQueue = state.queue.filter((a) => a.tempId !== tempId);
  setState({ queue: newQueue });
  persistQueue(newQueue).catch(() => {});
}

/** Get the number of pending (un-synced) items. */
export function getQueueLength(): number {
  return state.queue.filter((a) => a.status === 'pending' || a.status === 'failed').length;
}

/** Update the online status flag. */
export function setOnlineStatus(online: boolean): void {
  setState({
    isOnline: online,
    syncStatus: online ? state.syncStatus : 'offline',
  });
}

/**
 * Mark a queued action's status and persist.
 * Used internally by the sync engine.
 */
export function updateActionStatus(
  tempId: string,
  update: Partial<Pick<QueuedAction, 'status' | 'retries' | 'lastError' | 'serverId'>>,
): void {
  const newQueue = state.queue.map((a) =>
    a.tempId === tempId ? { ...a, ...update } : a,
  );
  setState({ queue: newQueue });
  persistQueue(newQueue).catch(() => {});
}

/** Set the sync status for the entire store. */
export function setSyncStatus(syncStatus: OfflineQueueState['syncStatus']): void {
  setState({ syncStatus });
}

/** Set the last-synced timestamp. */
export function setLastSyncAt(date: Date): void {
  setState({ lastSyncAt: date });
}

/**
 * Initialise the store by loading persisted data from IndexedDB.
 * Should be called once on app mount (client-side only).
 */
export async function initOfflineQueue(): Promise<void> {
  if (!isBrowser()) return;
  const persisted = await loadQueue();
  // Reset any items stuck in 'syncing' back to 'pending'
  const cleaned = persisted.map((a) =>
    a.status === 'syncing' ? { ...a, status: 'pending' as const } : a,
  );
  setState({
    queue: cleaned,
    isOnline: navigator.onLine,
    syncStatus: navigator.onLine ? 'idle' : 'offline',
  });
}
