'use client';
import { updateKdsOrderStatus } from './api';

export type OfflineAction = {
  id: string; // unique
  type: 'BUMP_ITEM';
  payload: {
    orderId: string;
    itemId: string;
    status: string;
  };
  timestamp: number;
  retryCount: number;
};

const QUEUE_KEY = 'kds_offline_queue';

export function enqueueAction(action: Omit<OfflineAction, 'id' | 'timestamp' | 'retryCount'>) {
    if (typeof window === 'undefined') return;
    
    const queue = getQueue();
    const newAction: OfflineAction = {
        ...action,
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        retryCount: 0
    };
    queue.push(newAction);
    saveQueue(queue);
    
    // Try processing immediately
    processQueue();
}

function getQueue(): OfflineAction[] {
    try {
        const item = localStorage.getItem(QUEUE_KEY);
        return item ? JSON.parse(item) : [];
    } catch {
        return [];
    }
}

function saveQueue(queue: OfflineAction[]) {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

let isProcessing = false;

export async function processQueue() {
    if (isProcessing || typeof window === 'undefined') return;
    
    const queue = getQueue();
    if (queue.length === 0) return;

    isProcessing = true;
    const remaining: OfflineAction[] = [];

    for (const action of queue) {
        try {
            if (action.type === 'BUMP_ITEM') {
                await updateKdsOrderStatus(action.payload.orderId, action.payload.itemId, action.payload.status as any);
            }
            // Success - don't add back to remaining
        } catch (err) {
            console.error('[Queue] Action failed', action, err);
            // Retry logic
            if (action.retryCount < 5) {
                remaining.push({ ...action, retryCount: action.retryCount + 1 });
            }
        }
    }

    saveQueue(remaining);
    isProcessing = false;
}

// Auto-process on load/interval
if (typeof window !== 'undefined') {
    setInterval(processQueue, 10000);
    window.addEventListener('online', processQueue);
}
