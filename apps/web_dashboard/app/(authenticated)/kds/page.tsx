'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { KdsSocketProvider, useKdsSocket } from '../../lib/kds-socket-context';
import { getStations, type KitchenStation } from '../../lib/api';
import { updateKdsOrderStatus, getKdsOrders } from '../../lib/api';
import type { KdsOrder, KdsOrderItem } from '../../lib/kds-types';
import KdsHeader from '../../components/kds/KdsHeader';
import KdsStationBar from '../../components/kds/KdsStationBar';
import KdsOrderCard from '../../components/kds/KdsOrderCard';
import KdsRecallPanel from '../../components/kds/KdsRecallPanel';

export default function KDSPage() {
  const [selectedStation, setSelectedStation] = useState('all');

  return (
    <KdsSocketProvider station={selectedStation}>
      <KDSInner selectedStation={selectedStation} onStationChange={setSelectedStation} />
    </KdsSocketProvider>
  );
}

interface KDSInnerProps {
  selectedStation: string;
  onStationChange: (station: string) => void;
}

function KDSInner({ selectedStation, onStationChange }: KDSInnerProps) {
  const { isConnected, state, dispatch } = useKdsSocket();
  const { orders, recalledOrders, isLoading } = state;

  const [stations, setStations] = useState<KitchenStation[]>([]);
  const [selectedOrderIndex, setSelectedOrderIndex] = useState(0);
  const [selectedItemIndex, setSelectedItemIndex] = useState(0);
  const [isRecallOpen, setIsRecallOpen] = useState(false);

  // Load stations from API
  useEffect(() => {
    console.log('[KDS Page] Loading stations...');
    getStations()
      .then((data) => {
        console.log('[KDS Page] Stations loaded:', data.length);
        setStations(data.filter((s) => s.isActive));
      })
      .catch((err) => console.error('[KDS Page] Failed to load stations:', err));
  }, []);

  // Sort: rush first, then by createdAt
  const sortedOrders = [...orders].sort((a, b) => {
    if (a.priority === 'rush' && b.priority !== 'rush') return -1;
    if (b.priority === 'rush' && a.priority !== 'rush') return 1;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  // Get targetTatMinutes for current station
  function getTargetTat(): number {
    if (selectedStation === 'all') {
      const avgTat = stations.reduce((sum, s) => sum + s.targetTatMinutes, 0) / (stations.length || 1);
      return avgTat || 10;
    }
    const st = stations.find((s) => s.name === selectedStation);
    return st?.targetTatMinutes ?? 10;
  }

  // Clamp selected order index
  useEffect(() => {
    if (selectedOrderIndex >= sortedOrders.length) {
      setSelectedOrderIndex(Math.max(0, sortedOrders.length - 1));
    }
  }, [sortedOrders.length, selectedOrderIndex]);

  // Cycle item status: pending -> preparing -> ready
  const cycleItemStatus = useCallback(
    async (orderId: string, itemId: string) => {
      const order = orders.find((o) => o.id === orderId);
      if (!order) return;
      const item = order.items.find((i) => i.id === itemId);
      if (!item) return;

      const nextStatus: Record<KdsOrderItem['status'], KdsOrderItem['status']> = {
        pending: 'preparing',
        preparing: 'ready',
        ready: 'ready',
      };
      const newStatus = nextStatus[item.status];
      if (newStatus === item.status) return;

      // Optimistic update
      dispatch({ type: 'UPDATE_ITEM', payload: { orderId, itemId, status: newStatus } });

      try {
        await updateKdsOrderStatus(orderId, itemId, newStatus);
      } catch {
        // Revert on failure by refetching
        const fresh = await getKdsOrders(selectedStation === 'all' ? undefined : selectedStation);
        dispatch({ type: 'SET_ORDERS', payload: fresh });
      }

      // Check if all items ready -> auto-remove
      const updatedOrder = orders.find((o) => o.id === orderId);
      if (updatedOrder) {
        const allReady = updatedOrder.items.every((i) =>
          i.id === itemId ? newStatus === 'ready' : i.status === 'ready'
        );
        if (allReady) {
          dispatch({ type: 'REMOVE_ORDER', payload: { orderId } });
        }
      }
    },
    [orders, dispatch, selectedStation]
  );

  // Bump all items on an order
  const bumpOrder = useCallback(
    async (orderId: string) => {
      const order = orders.find((o) => o.id === orderId);
      if (!order) return;

      const pending = order.items.filter((i) => i.status !== 'ready');
      if (pending.length === 0) return;

      // Optimistic: mark all ready
      for (const item of pending) {
        dispatch({ type: 'UPDATE_ITEM', payload: { orderId, itemId: item.id, status: 'ready' } });
      }

      try {
        await Promise.all(
          pending.map((item) => updateKdsOrderStatus(orderId, item.id, 'ready'))
        );
      } catch {
        const fresh = await getKdsOrders(selectedStation === 'all' ? undefined : selectedStation);
        dispatch({ type: 'SET_ORDERS', payload: fresh });
      }

      // Auto-remove (all items are now ready)
      dispatch({ type: 'REMOVE_ORDER', payload: { orderId } });
    },
    [orders, dispatch, selectedStation]
  );

  // Recall an order
  const recallOrder = useCallback(
    (orderId: string) => {
      dispatch({ type: 'RECALL_ORDER', payload: { orderId } });
      setIsRecallOpen(false);
    },
    [dispatch]
  );

  // Manual refresh
  const handleRefresh = useCallback(async () => {
    try {
      const fresh = await getKdsOrders(selectedStation === 'all' ? undefined : selectedStation);
      dispatch({ type: 'SET_ORDERS', payload: fresh });
    } catch {
      // silent
    }
  }, [selectedStation, dispatch]);

  // Fullscreen toggle
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Ignore if user is typing in an input
      if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return;

      switch (e.key) {
        case 'Tab': {
          e.preventDefault();
          if (sortedOrders.length === 0) return;
          if (e.shiftKey) {
            setSelectedOrderIndex((prev) => (prev <= 0 ? sortedOrders.length - 1 : prev - 1));
          } else {
            setSelectedOrderIndex((prev) => (prev >= sortedOrders.length - 1 ? 0 : prev + 1));
          }
          setSelectedItemIndex(0);
          break;
        }
        case ' ': {
          e.preventDefault();
          const order = sortedOrders[selectedOrderIndex];
          if (!order) return;
          const item = order.items[selectedItemIndex];
          if (item) {
            cycleItemStatus(order.id, item.id);
            // Move to next item
            if (selectedItemIndex < order.items.length - 1) {
              setSelectedItemIndex((prev) => prev + 1);
            }
          }
          break;
        }
        case 'Enter': {
          e.preventDefault();
          const order = sortedOrders[selectedOrderIndex];
          if (order) {
            bumpOrder(order.id);
          }
          break;
        }
        case 'ArrowDown': {
          e.preventDefault();
          const order = sortedOrders[selectedOrderIndex];
          if (order && selectedItemIndex < order.items.length - 1) {
            setSelectedItemIndex((prev) => prev + 1);
          }
          break;
        }
        case 'ArrowUp': {
          e.preventDefault();
          if (selectedItemIndex > 0) {
            setSelectedItemIndex((prev) => prev - 1);
          }
          break;
        }
        case 'r':
        case 'R': {
          setIsRecallOpen((prev) => !prev);
          break;
        }
        case 'f':
        case 'F': {
          toggleFullscreen();
          break;
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sortedOrders, selectedOrderIndex, selectedItemIndex, cycleItemStatus, bumpOrder, toggleFullscreen]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-950">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-4">
      <KdsHeader
        isConnected={isConnected}
        orderCount={sortedOrders.length}
        onRefresh={handleRefresh}
        onToggleFullscreen={toggleFullscreen}
        onToggleRecall={() => setIsRecallOpen((p) => !p)}
        isRecallOpen={isRecallOpen}
      />

      <KdsStationBar
        stations={stations}
        selected={selectedStation}
        onSelect={onStationChange}
      />

      {isRecallOpen && (
        <div className="mt-4">
          <KdsRecallPanel
            orders={recalledOrders.slice(0, 10)}
            onRecall={recallOrder}
            onClose={() => setIsRecallOpen(false)}
          />
        </div>
      )}

      {sortedOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-500">
          <div className="w-16 h-16 rounded-full bg-slate-800/60 flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          </div>
          <p className="text-lg font-medium">No pending orders</p>
          <p className="text-sm text-slate-600 mt-1">Orders will appear here in real-time</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 mt-4">
          {sortedOrders.map((order, idx) => (
            <KdsOrderCard
              key={order.id}
              order={order}
              isSelected={idx === selectedOrderIndex}
              selectedItemIndex={idx === selectedOrderIndex ? selectedItemIndex : -1}
              targetTatMinutes={getTargetTat()}
              onBumpItem={cycleItemStatus}
              onBumpOrder={bumpOrder}
            />
          ))}
        </div>
      )}

      {/* Keyboard shortcut legend */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex gap-3 text-[10px] text-slate-600">
        <span>Tab: Navigate</span>
        <span>Space: Bump item</span>
        <span>Enter: Bump order</span>
        <span>R: Recall</span>
        <span>F: Fullscreen</span>
      </div>
    </div>
  );
}
