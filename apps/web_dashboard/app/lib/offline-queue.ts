// Offline queue for KDS actions — persisted in localStorage with mutex and retry
interface QueuedAction {
  type: string;
  payload: any;
  timestamp: number;
  retries: number;
}

const QUEUE_KEY = 'kds_offline_queue';
const MAX_RETRIES = 3;
const STALE_THRESHOLD = 30 * 60 * 1000; // 30 minutes
let processing = false;

function loadQueue(): QueuedAction[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const items: QueuedAction[] = JSON.parse(raw);
    // Filter out stale actions
    const now = Date.now();
    return items.filter((a) => now - a.timestamp < STALE_THRESHOLD);
  } catch {
    return [];
  }
}

function saveQueue(queue: QueuedAction[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // Storage full or unavailable — continue with in-memory only
  }
}

export function enqueueAction(action: { type: string; payload: any }) {
  const queue = loadQueue();
  queue.push({
    ...action,
    timestamp: Date.now(),
    retries: 0,
  });
  saveQueue(queue);

  // Process queue if online
  if (typeof window !== 'undefined' && navigator.onLine) {
    processQueue();
  }
}

async function processQueue() {
  // Mutex — prevent concurrent processing
  if (processing) return;
  processing = true;

  try {
    let queue = loadQueue();

    while (queue.length > 0) {
      const action = queue[0];

      try {
        if (action.type === 'BUMP_ITEM') {
          const { updateKdsOrderStatus } = await import('./api');
          await updateKdsOrderStatus(
            action.payload.orderId,
            action.payload.itemId,
            action.payload.status
          );
        }
        // Success — remove from queue
        queue.shift();
        saveQueue(queue);
      } catch (error) {
        console.error('[Offline Queue] Failed to process action:', error);
        action.retries++;

        if (action.retries >= MAX_RETRIES) {
          // Skip poison-pill action after max retries
          console.warn('[Offline Queue] Dropping action after max retries:', action);
          queue.shift();
          saveQueue(queue);
        } else {
          // Save updated retry count and stop — will retry on next trigger
          queue[0] = action;
          saveQueue(queue);
          break;
        }
      }
    }
  } finally {
    processing = false;
  }
}

// Auto-process queue when coming online (only register once)
if (typeof window !== 'undefined') {
  // Use a flag to prevent HMR duplicate listeners
  if (!(window as any).__kds_queue_listener) {
    (window as any).__kds_queue_listener = true;
    window.addEventListener('online', () => processQueue());
  }
}
