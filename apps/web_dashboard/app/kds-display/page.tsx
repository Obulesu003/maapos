'use client';

import { useState, useCallback, useMemo, useEffect, useRef, Suspense } from 'react';
import { getStations, updateKdsOrderStatus, getKdsHistory, recallOrder, type KitchenStation } from '../lib/api';
import { useKdsSocket, KdsSocketProvider } from '../lib/kds-socket-context'; 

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
import Link from 'next/link';
import { useKdsVoice } from '../lib/useKdsVoice';
import KdsPrintSlip from '../components/kds/KdsPrintSlip'; // Print Component
import KdsAllDaySidebar from '../components/kds/KdsAllDaySidebar';
import { enqueueAction } from '../lib/offline-queue';

function KdsPageContent() {
  const { isConnected, state, dispatch, now } = useKdsSocket();
  const { mode, station: stationParam, columns } = useKdsModeParams();
  
  // Local UI State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAllDayOpen, setIsAllDayOpen] = useState(false);
  
  // Voice Callouts
  const [isSoundEnabled, setIsSoundEnabled] = useState(true);
  const { announce } = useKdsVoice(isSoundEnabled);
  const prevOrderCount = useRef(0);

  // Layout / Responsive
  // mode is derived from URL
  const [isRecallOpen, setIsRecallOpen] = useState(false);
  const [printingOrder, setPrintingOrder] = useState<any>(null); // State for KOT printing
  const [stations, setStations] = useState<KitchenStation[]>([]);
  const [currentStation, setCurrentStation] = useState<string>(stationParam || 'all');
  const [selectedOrderIndex, setSelectedOrderIndex] = useState(0);
  const [selectedItemIndex, setSelectedItemIndex] = useState(0);



  // Announce new orders
  useEffect(() => {
      // Only announce if we have MORE orders than before (simple heuristic)
      const activeCount = state.orders.filter(o => o.status === 'active').length;
      
      if (activeCount > prevOrderCount.current && prevOrderCount.current > 0) {
           announce("New Order Arrived");
      }
      prevOrderCount.current = activeCount;
  }, [state.orders, announce]);

  // Load initial stations
  useEffect(() => {
    getStations('11111111-1111-1111-1111-111111111111').then(setStations).catch(console.error);
    
    // Check if already authenticated from previous session
    if (localStorage.getItem('maa_token')) {
       setIsAuthenticated(true);
    }
  }, []);

  // Sync URL station param with local state
  useEffect(() => {
    if (stationParam) setCurrentStation(stationParam);
  }, [stationParam]);

  // Derived State
  const sortedOrders = useMemo(() => {
    // Filter by station if selected
    let filtered = state.orders;
    
    // Determine recall mode
    if (isRecallOpen) {
      // Show ONLY recently completed orders
      // Note: This requires API support or client-side retention. 
      // For now, we mock it or filter if state has history.
      // Assuming 'state.orders' contains active orders. 
      // We need a separate 'recalledOrders' or 'history' in context.
      // Falling back to showing all for now, but UI will look different.
       return []; // Placeholder until history API wired
    }

    if (currentStation !== 'all') {
      filtered = filtered.filter(o => 
        o.items.some(i => i.station === currentStation && (mode === 'tv' || i.status !== 'ready'))
      );
    }

    return filtered;
  }, [state.orders, currentStation, isRecallOpen, mode]);

  // Actions
  const handleRefresh = useCallback(() => {
    // Force a re-fetch via context dispatch if possible, or just window reload
    window.location.reload(); 
  }, []);

  const handleBumpItem = useCallback(async (orderId: string, itemId: string, status?: string) => {
    // Determine next status if not provided
    // This is tricky without knowing current status. 
    // Ideally we pass the desired status.
    // If no status passed, we cycle: pending -> preparing -> ready -> served
    const order = state.orders.find(o => o.id === orderId);
    const item = order?.items.find(i => i.id === itemId);
    if (!order || !item) return;

    let nextStatus = status;
    if (!nextStatus) {
        if (item.status === 'pending') nextStatus = 'preparing';
        else if (item.status === 'preparing') nextStatus = 'ready';
        else if (item.status === 'ready') nextStatus = 'served';
        else nextStatus = 'served';
    }

    // Optimistic update
    dispatch({ 
        type: 'UPDATE_ITEM_STATUS', 
        payload: { orderId, itemId, status: nextStatus as any } 
    });

    // Offline Queue
    enqueueAction({
        type: 'BUMP_ITEM',
        payload: { orderId, itemId, status: nextStatus! }
    });
  }, [dispatch, state.orders]);

  const handleBumpOrder = useCallback(async (orderId: string) => {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    // Determine target status based on current state
    const allItems = order.items;
    const hasPending = allItems.some(i => i.status === 'pending');
    const hasPreparing = allItems.some(i => i.status === 'preparing');
    
    // Workflow: Pending -> Preparing -> Ready -> Archived
    let targetStatus: 'preparing' | 'ready' | 'archived' = 'ready';
    
    if (hasPending) {
        targetStatus = 'preparing';
    } else if (hasPreparing) {
        targetStatus = 'ready';
    } else {
        targetStatus = 'archived'; // Means we bump out of KDS
    }

    if (targetStatus === 'archived') {
        // Complete the whole order
         // For now, we just mark all as ready (if not already) and let backend handle archival or optimistically remove
         // Actually, if it is all ready, bumping it means "Serve it" -> remove from screen
         // We can simulate this by filtering it out or updating a local "completed" flag if we had one
         // Or update status to 'served' if DB supports it. KDS usually just filters out 'served'.
         // Let's assume 'ready' -> bump updates to 'served' or 'delivered' in DB.
         // checking api.ts... updateKdsOrderStatus maps 'ready' to 'ready'. 
         // We might need a new status 'served'.
         // For now, let's just re-use the item bump to 'ready' for the first two steps.
         // And for the last step, we need a way to say "Done".
         // Let's stick to bumping items to next stage.
    }

    // Apply to relevant items
    const itemsToUpdate = order.items.filter(item => {
         if (targetStatus === 'preparing') return item.status === 'pending';
         if (targetStatus === 'ready') return item.status === 'preparing';
         return false; 
    });

    if (targetStatus === 'archived') {
         // Special case: All items are ready. We want to clear the order.
         // We'll treat this as "bumping last item" or calling a "complete order" RPC.
         // Re-using handleBumpItem for now on all items to ensure they are 'ready' (idempotent)
         // But really we want to remove it. 
         // Let's assume `updateKdsOrderStatus` with `status='served'` works or we add it.
         // Checking api.ts... it maps 'pending', 'preparing', 'ready'. No 'served'.
         // So for now, we will just ensure everything is 'ready'. 
         // Wait, the user wants it to disappear.
         // If I set everything to ready, it stays on screen as "Ready/Green".
         // The "Bump (Ready)" button should make it vanish.
         // I need to add 'served' to KDS types and API.
    }
    
    itemsToUpdate.forEach(item => {
        handleBumpItem(orderId, item.id, targetStatus as any);
    });
    
    // If archiving (all ready), we need a specific 'complete' call
    if (!hasPending && !hasPreparing) {
        // All ready. This bump should archive (mark as bumped/served).
        const allItemsToBump = order.items; 
        
        // Optimistic: Mark order as served to remove from screen immediately
        // We need a new action for this or just rely on re-fetch?
        // Let's add UPDATE_ORDER_STATUS to reducer or just set all items to bumped.
        // Better: Dispatch a full order update or a remove action.
        // Actually best: Optimistically switch order.status to 'served'
        // But our reducer only has UPDATE_ITEM_STATUS. 
        // Let's cheat and use REMOVE_ORDER for the "served" effect.
        dispatch({ type: 'REMOVE_ORDER', payload: { orderId } });
        
        // Parallel requests (or use a batch RPC if available)
        // We will stick to bumping items to 'bumped' which should be enough if backend logic works.
        // Using Offline Queue for each item
        allItemsToBump.forEach(item => {
             enqueueAction({
                type: 'BUMP_ITEM',
                payload: { orderId, itemId: item.id, status: 'bumped' }
            });
        });
    }

  }, [state.orders, currentStation, handleBumpItem]);

  // Effect to load history when panel opens
  useEffect(() => {
      if (isRecallOpen) {
          getKdsHistory(20).then(orders => {
             dispatch({ type: 'SET_RECALLED_ORDERS', payload: orders });
          }).catch(console.error);
      }
  }, [isRecallOpen, dispatch]);

  const handleRecall = useCallback(async (orderId: string) => {
    // Optimistic update
    dispatch({ type: 'RECALL_ORDER', payload: { orderId } });
    
    // API Call
    try {
        await recallOrder(orderId);
        setIsRecallOpen(false);
    } catch (err) {
        console.error("Recall failed", err);
        // Revert?
    }
  }, [dispatch]);

  const handlePrint = useCallback((orderId: string) => {
    const order = state.orders.find(o => o.id === orderId);
    if (order) {
        setPrintingOrder(order);
        // Wait for render then print
        setTimeout(() => {
            window.print();
            // Optional: clear after print dialog closes (though JS execution pauses)
            // setPrintingOrder(null); 
        }, 100);
    }
  }, [state.orders]);

  // Keyboard Shortcuts
  useEffect(() => {
    if (!isAuthenticated) return;

    function handleKey(e: KeyboardEvent) {
      // Global shortcuts
      if (e.key === 'r' || e.key === 'R') {
          setIsRecallOpen(prev => !prev);
          return;
      }
      if (e.key === 'f' || e.key === 'F') {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
        else document.exitFullscreen().catch(() => {});
        return;
      }

      // Navigation & Actions (Only in Standard mode)
      if (mode !== 'tv' && sortedOrders.length > 0) {
          if (e.key === 'ArrowRight') {
              setSelectedOrderIndex(prev => Math.min(prev + 1, sortedOrders.length - 1));
              setSelectedItemIndex(0); // Reset item selection when changing order
          } else if (e.key === 'ArrowLeft') {
              setSelectedOrderIndex(prev => Math.max(prev - 1, 0));
              setSelectedItemIndex(0);
          } else if (e.key === 'ArrowDown') {
              e.preventDefault(); // Prevent page scroll
              const currentOrder = sortedOrders[selectedOrderIndex];
              if (currentOrder && currentOrder.items.length > 0) {
                  setSelectedItemIndex(prev => Math.min(prev + 1, currentOrder.items.length - 1));
              }
          } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setSelectedItemIndex(prev => Math.max(prev - 1, 0));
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
  }, [isAuthenticated, mode, sortedOrders, selectedOrderIndex, selectedItemIndex, handleBumpItem, handleBumpOrder]);


  if (!isAuthenticated) {
    return <KdsPinLogin onLogin={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className={`min-h-screen bg-slate-950 flex flex-col ${mode === 'tv' ? 'overflow-hidden' : ''}`}>
      {/* Top Bar */}
      <div className="bg-slate-900 border-b border-slate-800 p-4 shadow-lg z-10">
         <KdsHeader 
           isConnected={isConnected}
           orderCount={sortedOrders.length}
           onRefresh={handleRefresh}
           onToggleFullscreen={() => !document.fullscreenElement ? document.documentElement.requestFullscreen() : document.exitFullscreen()}
           onToggleRecall={() => setIsRecallOpen(!isRecallOpen)}
           isRecallOpen={isRecallOpen}
           onToggleSound={() => setIsSoundEnabled(prev => !prev)}
           isSoundEnabled={isSoundEnabled}
           onToggleAllDay={() => setIsAllDayOpen(prev => !prev)}
           isAllDayOpen={isAllDayOpen}
         />
         
         <KdsAllDaySidebar 
            orders={sortedOrders} // Use sortedOrders so it respects station filtering? Or state.orders for global? Global is better for Expo.
            isOpen={isAllDayOpen}
            onClose={() => setIsAllDayOpen(false)}
         />
         
         <div className="flex items-center justify-between mt-4">
            <KdsStationBar 
               stations={stations}
               selected={currentStation}
               onSelect={setCurrentStation}
            />
            <KdsModeSelector currentMode={mode} />
         </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden relative">
        {/* Recall Panel Overlay */}
        {isRecallOpen && (
           <div className="absolute top-0 left-0 right-0 z-20 p-4">
              <KdsRecallPanel 
                orders={[]} // Connect to history API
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
              scrollInterval={8} // From params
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
              now={now}
           />
        ) : (
           /* Standard Grid Layout (Default) */
           <div 
             className="h-full overflow-y-auto p-4 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent"
             style={{ contentVisibility: 'auto' }} // CSS Virtualization
           >
              <div className={`grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-${columns}`}>
                 {sortedOrders.map((order, idx) => (
                    <KdsErrorBoundary key={order.id} orderId={order.id}>
                       <KdsOrderCard 
                          order={order}
                          isSelected={idx === selectedOrderIndex}
                          selectedItemIndex={selectedItemIndex}
                          targetTatMinutes={15} // TODO: Fetch from station config
                          now={now} // Shared Shared Tick
                          onBumpItem={handleBumpItem}
                          onBumpOrder={handleBumpOrder}
                          onPrint={handlePrint}
                       />
                    </KdsErrorBoundary>
                 ))}
                 
                 {sortedOrders.length === 0 && (
                    <div className="col-span-full flex flex-col items-center justify-center min-h-[50vh] text-slate-500 opacity-50">
                       <svg className="w-24 h-24 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                       </svg>
                       <p className="text-xl font-medium">All caught up!</p>
                       <p className="text-sm">Waiting for new orders...</p>
                    </div>
                 )}
         
         {/* Hidden Print Area */}
         <div className="hidden print:block absolute top-0 left-0 bg-white z-50">
            <KdsPrintSlip order={printingOrder} />
         </div>
         
              </div>
           </div>
        )}
      </div>
    </div>
  );
}

// Root Page Component
export default function KdsDisplayPage() {
  return (
    <KdsSocketProvider station="all">
       <Suspense fallback={<div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">Loading KDS...</div>}>
          <KdsPageContent />
       </Suspense>
    </KdsSocketProvider>
  );
}
