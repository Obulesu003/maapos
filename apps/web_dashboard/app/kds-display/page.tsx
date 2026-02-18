'use client';

import { useState, useCallback, useMemo, useEffect, useRef, Suspense } from 'react';
import { getStations, updateKdsOrderStatus, getKdsHistory, recallOrder } from '../lib/api';
import { useKdsSocket, KdsSocketProvider } from '../lib/kds-socket-context';
import {
  getKdsSession,
  clearKdsSession,
  getDefaultStation,
  getAccessibleStations,
  type KdsSession,
} from '../lib/kds-auth';

// Components
import KdsPinLogin from '../components/kds/KdsPinLogin';
import KdsHeader from '../components/kds/KdsHeader';
import KdsStationBar from '../components/kds/KdsStationBar';
import KdsOrderCard from '../components/kds/KdsOrderCard';
import KdsModeSelector, { useKdsModeParams } from '../components/kds/KdsModeSelector';
import KdsRecallPanel from '../components/kds/KdsRecallPanel';
import { KdsErrorBoundary } from '../components/kds/KdsErrorBoundary';
import KdsTvLayout from '../components/kds/KdsTvLayout';
import KdsTabletLayout from '../components/kds/KdsTabletLayout';
import KdsExpoLayout from '../components/kds/KdsExpoLayout';
import { useKdsVoice } from '../lib/useKdsVoice';
import KdsPrintSlip from '../components/kds/KdsPrintSlip';
import { isNativePlatform } from '@/app/lib/printer';
import { useOutletSettings } from '../lib/useOutletSettings';
import KdsAllDaySidebar from '../components/kds/KdsAllDaySidebar';
import KdsSettingsPanel from '../components/kds/KdsSettingsPanel';
import { enqueueAction } from '../lib/offline-queue';

function KdsPageContent() {
  const { isConnected, state, dispatch, now, suppressNextPoll } = useKdsSocket();
  const { mode, station: stationParam, columns } = useKdsModeParams();
  const { settings: outletSettings } = useOutletSettings();

  // Local UI State
  const [session, setSession] = useState<KdsSession | null>(null);
  const [isAllDayOpen, setIsAllDayOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Voice Callouts
  const [isSoundEnabled, setIsSoundEnabled] = useState(true);
  const { announce } = useKdsVoice(isSoundEnabled);
  const prevOrderCount = useRef(0);

  // Layout / Responsive
  const [isRecallOpen, setIsRecallOpen] = useState(false);
  const [printingOrder, setPrintingOrder] = useState<any>(null);
  const [stations, setStations] = useState<any[]>([]);
  const [currentStation, setCurrentStation] = useState<string>(stationParam || 'all');
  const [selectedOrderIndex, setSelectedOrderIndex] = useState(0);
  const [selectedItemIndex, setSelectedItemIndex] = useState(0);

  // Announce new orders
  useEffect(() => {
    const activeCount = state.orders.filter((o) => o.status === 'active').length;

    if (activeCount > prevOrderCount.current && prevOrderCount.current > 0) {
      announce('New Order Arrived');
    }
    prevOrderCount.current = activeCount;
  }, [state.orders, announce]);

  // Load initial stations and check authentication
  useEffect(() => {
    getStations('11111111-1111-1111-1111-111111111111')
      .then(setStations)
      .catch(console.error);

    // Check if already authenticated from previous session
    const existingSession = getKdsSession();
    if (existingSession) {
      setSession(existingSession);
      // Set default station based on role
      const defaultSt = getDefaultStation(existingSession);
      setCurrentStation(defaultSt);
    }
  }, []);

  // Sync URL station param with local state
  useEffect(() => {
    if (stationParam) setCurrentStation(stationParam);
  }, [stationParam]);

  // Handle station login
  const handleLogin = useCallback((newSession: KdsSession) => {
    setSession(newSession);
    const defaultSt = getDefaultStation(newSession);
    setCurrentStation(defaultSt);
  }, []);

  // Handle logout
  const handleLogout = useCallback(() => {
    clearKdsSession();
    setSession(null);
    window.location.reload();
  }, []);

  // Filter stations based on role
  const accessibleStations = useMemo(() => {
    if (!session) return [];
    const accessible = getAccessibleStations(session);
    return stations.filter((s) => accessible.includes(s.name.toLowerCase()) || accessible.includes('all'));
  }, [session, stations]);

  // Derived State
  const sortedOrders = useMemo(() => {
    let filtered = state.orders;

    // Determine recall mode
    if (isRecallOpen) {
      return [];
    }

    if (currentStation !== 'all') {
      const stationLower = currentStation.toLowerCase();
      filtered = filtered.filter((o) =>
        o.items.some((i) => {
          if (i.station.toLowerCase() !== stationLower) return false;
          if (mode === 'tv') return true;
          return !['ready', 'served', 'bumped'].includes(i.status);
        })
      );
    } else {
      filtered = filtered.filter((o) =>
        o.items.some((i) => !['served', 'bumped'].includes(i.status))
      );
    }

    return filtered;
  }, [state.orders, currentStation, isRecallOpen, mode]);

  // Actions
  const handleRefresh = useCallback(() => {
    window.location.reload();
  }, []);

  const handleBumpItem = useCallback(
    async (orderId: string, itemId: string, status?: string) => {
      const order = state.orders.find((o) => o.id === orderId);
      const item = order?.items.find((i) => i.id === itemId);
      if (!order || !item) return;

      let nextStatus = status;
      if (!nextStatus) {
        if (item.status === 'pending') nextStatus = 'preparing';
        else if (item.status === 'preparing') nextStatus = 'ready';
        else if (item.status === 'ready') nextStatus = 'served';
        else nextStatus = 'served';
      }

      // Suppress polling so optimistic update isn't overwritten
      suppressNextPoll();

      // Optimistic update
      dispatch({
        type: 'UPDATE_ITEM_STATUS',
        payload: { orderId, itemId, status: nextStatus as any },
      });

      // Offline Queue
      enqueueAction({
        type: 'BUMP_ITEM',
        payload: { orderId, itemId, status: nextStatus! },
      });
    },
    [dispatch, state.orders, suppressNextPoll]
  );

  const handleBumpOrder = useCallback(
    async (orderId: string) => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return;

      suppressNextPoll();

      const allItems = order.items;
      const hasPending = allItems.some((i) => i.status === 'pending');
      const hasPreparing = allItems.some((i) => i.status === 'preparing');

      let targetStatus: 'preparing' | 'ready' | 'archived' = 'ready';

      if (hasPending) {
        targetStatus = 'preparing';
      } else if (hasPreparing) {
        targetStatus = 'ready';
      } else {
        targetStatus = 'archived';
      }

      const itemsToUpdate = order.items.filter((item) => {
        if (targetStatus === 'preparing') return item.status === 'pending';
        if (targetStatus === 'ready') return item.status === 'preparing';
        return false;
      });

      if (targetStatus === 'archived') {
        // Optimistic: mark all items as bumped locally (instead of REMOVE_ORDER)
        // so that sortedOrders filter hides the order, but if poll/realtime
        // returns the order before server finishes, local state still shows bumped.
        order.items.forEach((item) => {
          dispatch({
            type: 'UPDATE_ITEM_STATUS',
            payload: { orderId, itemId: item.id, status: 'bumped' },
          });
          enqueueAction({
            type: 'BUMP_ITEM',
            payload: { orderId, itemId: item.id, status: 'bumped' },
          });
        });
      } else {
        itemsToUpdate.forEach((item) => {
          handleBumpItem(orderId, item.id, targetStatus as any);
        });
      }
    },
    [state.orders, handleBumpItem, dispatch, suppressNextPoll]
  );

  // Effect to load history when panel opens
  useEffect(() => {
    if (isRecallOpen) {
      getKdsHistory(20, session?.role === 'station' ? currentStation : undefined)
        .then((orders) => {
          dispatch({ type: 'SET_RECALLED_ORDERS', payload: orders });
        })
        .catch(console.error);
    }
  }, [isRecallOpen, dispatch, session, currentStation]);

  const handleRecall = useCallback(
    async (orderId: string) => {
      suppressNextPoll();
      dispatch({ type: 'RECALL_ORDER', payload: { orderId } });

      try {
        await recallOrder(orderId);
        setIsRecallOpen(false);
      } catch (err) {
        console.error('Recall failed, rolling back', err);
        dispatch({ type: 'UNDO_RECALL', payload: { orderId } });
      }
    },
    [dispatch, suppressNextPoll]
  );

  const handlePrint = useCallback(
    (orderId: string) => {
      const order = state.orders.find((o) => o.id === orderId);
      if (order) {
        setPrintingOrder(order);
        // On native, KdsPrintSlip handles ESC/POS printing via its useEffect.
        // On browser, trigger the HTML print path.
        if (!isNativePlatform()) {
          setTimeout(() => {
            window.print();
          }, 100);
        }
      }
    },
    [state.orders]
  );

  // Keyboard Shortcuts
  useEffect(() => {
    if (!session) return;

    function handleKey(e: KeyboardEvent) {
      // Don't handle shortcuts when typing in input fields
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;

      if (e.key === 'r' || e.key === 'R') {
        setIsRecallOpen((prev) => !prev);
        return;
      }
      if (e.key === 's' || e.key === 'S') {
        setIsSettingsOpen((prev) => !prev);
        return;
      }
      if (e.key === 'f' || e.key === 'F') {
        if (!document.fullscreenElement)
          document.documentElement.requestFullscreen().catch(() => {});
        else document.exitFullscreen().catch(() => {});
        return;
      }

      if (mode !== 'tv' && sortedOrders.length > 0) {
        if (e.key === 'ArrowRight') {
          setSelectedOrderIndex((prev) => Math.min(prev + 1, sortedOrders.length - 1));
          setSelectedItemIndex(0);
        } else if (e.key === 'ArrowLeft') {
          setSelectedOrderIndex((prev) => Math.max(prev - 1, 0));
          setSelectedItemIndex(0);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          const currentOrder = sortedOrders[selectedOrderIndex];
          if (currentOrder && currentOrder.items.length > 0) {
            setSelectedItemIndex((prev) => Math.min(prev + 1, currentOrder.items.length - 1));
          }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedItemIndex((prev) => Math.max(prev - 1, 0));
        } else if (e.code === 'Space') {
          e.preventDefault();
          const currentOrder = sortedOrders[selectedOrderIndex];
          if (currentOrder) {
            const item = currentOrder.items[selectedItemIndex];
            if (item) handleBumpItem(currentOrder.id, item.id);
          }
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const currentOrder = sortedOrders[selectedOrderIndex];
          if (currentOrder) handleBumpOrder(currentOrder.id);
        }
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [session, mode, sortedOrders, selectedOrderIndex, selectedItemIndex, handleBumpItem, handleBumpOrder]);

  if (!session) {
    return <KdsPinLogin onLogin={handleLogin} />;
  }

  return (
    <div className={`min-h-[100dvh] bg-slate-950 flex flex-col ${mode === 'tv' ? 'overflow-hidden' : ''}`}>
      {/* Top Bar */}
      <div className="bg-slate-900 border-b border-slate-800 p-4 shadow-lg z-10">
        <KdsHeader
          isConnected={isConnected}
          orderCount={sortedOrders.length}
          session={session}
          onLogout={handleLogout}
          onRefresh={handleRefresh}
          onToggleFullscreen={() =>
            !document.fullscreenElement
              ? document.documentElement.requestFullscreen()
              : document.exitFullscreen()
          }
          onToggleRecall={() => setIsRecallOpen(!isRecallOpen)}
          isRecallOpen={isRecallOpen}
          onToggleSound={() => setIsSoundEnabled((prev) => !prev)}
          isSoundEnabled={isSoundEnabled}
          onToggleAllDay={() => setIsAllDayOpen((prev) => !prev)}
          isAllDayOpen={isAllDayOpen}
          onToggleSettings={() => setIsSettingsOpen((prev) => !prev)}
          isSettingsOpen={isSettingsOpen}
        />

        <KdsAllDaySidebar
          isOpen={isAllDayOpen}
          onClose={() => setIsAllDayOpen(false)}
        />

        <KdsSettingsPanel
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          currentMode={mode}
          currentStation={currentStation}
          currentColumns={columns}
          stations={stations}
        />

        <div className="flex items-center justify-between mt-4">
          <KdsStationBar stations={accessibleStations} selected={currentStation} onSelect={(s) => {
            if (s === 'all' && session?.role === 'station') return;
            setCurrentStation(s);
          }} />
          <KdsModeSelector currentMode={mode} />
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden relative">
        {/* Recall Panel Overlay */}
        {isRecallOpen && (
          <div className="absolute top-0 left-0 right-0 z-20 p-4">
            <KdsRecallPanel
              orders={state.recalledOrders}
              onRecall={handleRecall}
              onClose={() => setIsRecallOpen(false)}
            />
          </div>
        )}

        {/* Layout Switcher */}
        {mode === 'tv' ? (
          <KdsTvLayout
            orders={sortedOrders}
            columns={columns}
            scrollInterval={8}
            isConnected={isConnected}
            targetTatMinutes={15}
            stationName={currentStation}
          />
        ) : mode === 'tablet' ? (
          <KdsTabletLayout
            orders={sortedOrders}
            stations={stations}
            selectedStation={currentStation}
            onSelectStation={setCurrentStation}
            isConnected={isConnected}
            targetTatMinutes={15}
            onBumpItem={handleBumpItem}
            onBumpOrder={handleBumpOrder}
            onRefresh={handleRefresh}
            onPrint={handlePrint}
          />
        ) : mode === 'expo' ? (
          <KdsExpoLayout
            orders={sortedOrders}
            onBumpItem={handleBumpItem}
            onBumpOrder={handleBumpOrder}
            onPrint={handlePrint}
            now={now.getTime()}
          />
        ) : (
          /* Standard Grid Layout (Default) */
          <div
            className="h-full overflow-y-auto p-4 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent"
            style={{ contentVisibility: 'auto' }}
          >
            <div className={`grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 ${
              { 1: 'xl:grid-cols-1', 2: 'xl:grid-cols-2', 3: 'xl:grid-cols-3', 4: 'xl:grid-cols-4', 5: 'xl:grid-cols-5', 6: 'xl:grid-cols-6' }[columns] || 'xl:grid-cols-4'
            }`}>
              {sortedOrders.map((order, idx) => (
                <KdsErrorBoundary key={order.id} orderId={order.id}>
                  <KdsOrderCard
                    order={order}
                    isSelected={idx === selectedOrderIndex}
                    selectedItemIndex={selectedItemIndex}
                    targetTatMinutes={15}
                    now={now.getTime()}
                    onBumpItem={handleBumpItem}
                    onBumpOrder={handleBumpOrder}
                    onPrint={handlePrint}
                  />
                </KdsErrorBoundary>
              ))}

              {sortedOrders.length === 0 && (
                <div className="col-span-full flex flex-col items-center justify-center min-h-[50vh] text-slate-500 opacity-50">
                  <svg
                    className="w-24 h-24 mb-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1}
                      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <p className="text-xl font-medium">All caught up!</p>
                  <p className="text-sm">Waiting for new orders...</p>
                </div>
              )}

            </div>
          </div>
        )}
      </div>

      {/* Print Slip — rendered at root level, hidden on screen, shown only in print */}
      <KdsPrintSlip order={printingOrder} restaurantName={outletSettings.name} />
    </div>
  );
}

// Root Page Component
export default function KdsDisplayPage() {
  return (
    <KdsSocketProvider station="all">
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
            Loading KDS...
          </div>
        }
      >
        <KdsPageContent />
      </Suspense>
    </KdsSocketProvider>
  );
}
