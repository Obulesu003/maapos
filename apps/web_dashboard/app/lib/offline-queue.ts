// Offline queue for KDS actions
interface QueuedAction {
  type: string;
  payload: any;
  timestamp: number;
}

const queue: QueuedAction[] = [];

export function enqueueAction(action: { type: string; payload: any }) {
  queue.push({
    ...action,
    timestamp: Date.now(),
  });

  // Process queue if online
  if (typeof window !== 'undefined' && navigator.onLine) {
    processQueue();
  }
}

async function processQueue() {
  while (queue.length > 0) {
    const action = queue[0];
    try {
      // Process action based on type
      if (action.type === 'BUMP_ITEM') {
        const { updateKdsOrderStatus } = await import('./api');
        await updateKdsOrderStatus(
          action.payload.orderId,
          action.payload.itemId,
          action.payload.status
        );
      }
      // Remove from queue if successful
      queue.shift();
    } catch (error) {
      console.error('[Offline Queue] Failed to process action:', error);
      break; // Stop processing on error
    }
  }
}

// Auto-process queue when coming online
if (typeof window !== 'undefined') {
  window.addEventListener('online', processQueue);
}
