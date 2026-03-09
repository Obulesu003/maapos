'use client';

import { createContext, useContext, useEffect, useState, useRef, useCallback, ReactNode } from 'react';
import { supabase } from './supabaseClient';
import { useKdsReducer, type KdsState, type KdsDispatch, type KdsOrder, type KdsOrderItem } from './useKdsReducer';

interface KdsSocketContextValue {
  isConnected: boolean;
  state: KdsState;
  dispatch: KdsDispatch;
  now: Date;
  /** Call this after a local optimistic update to suppress the next poll cycle */
  suppressNextPoll: () => void;
}

const KdsSocketContext = createContext<KdsSocketContextValue | null>(null);

const POLL_INTERVAL = 4000; // 4s
const CLOCK_INTERVAL = 1000;
const SUPPRESS_DURATION = 8000; // 8s — longer to handle slow networks

function mapOrderItems(rawItems: any[]): KdsOrderItem[] {
  return (rawItems || []).map((item: any) => ({
    id: item.id,
    productName: item.product_name || item.productName || 'Unknown',
    quantity: item.quantity || 1,
    modifiers: item.modifiers || [],
    notes: item.notes || '',
    station: item.station || item.products?.kitchen_station || 'general',
    status: item.status || 'pending',
  }));
}

function mapOrder(raw: any): KdsOrder | null {
  // Map items and filter out KDS-excluded items (station === 'none')
  const allItems = mapOrderItems(raw.order_items || raw.items || []);
  const filteredItems = allItems.filter((item) => item.station !== 'none');

  // Skip orders with zero visible items
  if (filteredItems.length === 0) return null;

  return {
    id: raw.id,
    orderNumber: raw.order_number || raw.orderNumber || 0,
    tableNumber: raw.table_number || raw.tableNumber || undefined,
    items: filteredItems,
    createdAt: raw.created_at || raw.createdAt || new Date().toISOString(),
    status: raw.status || 'active',
    priority: raw.priority || 'normal',
    guestName: raw.guest_name || raw.guestName || undefined,
    guestPhone: raw.guest_phone || raw.guestPhone || undefined,
    orderType: raw.order_type || raw.orderType || undefined,
    paymentMethod: raw.payment_method || raw.paymentMethod || undefined,
    paymentStatus: raw.payment_status || raw.paymentStatus || undefined,
    totalAmount: raw.total_amount ?? raw.totalAmount ?? undefined,
    notes: raw.notes || undefined,
    deliveryAddress: raw.delivery_address || raw.deliveryAddress || undefined,
  };
}

async function fetchActiveOrders(outletId: string): Promise<KdsOrder[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*, products(kitchen_station))')
    .eq('outlet_id', outletId)
    .in('status', ['pending', 'preparing', 'ready', 'active', 'in_progress'])
    .order('created_at', { ascending: true })
    .limit(100);

  if (error) {
    console.error('[KdsSocket] Failed to fetch orders:', error);
    throw error; // Propagate so callers can handle connection state
  }

  const orders = (data || []).map(mapOrder).filter((o): o is KdsOrder => o !== null);
  return orders;
}

interface KdsSocketProviderProps {
  station?: string;
  children: ReactNode;
}

export function KdsSocketProvider({ station = 'all', children }: KdsSocketProviderProps) {
  const [state, dispatch] = useKdsReducer();
  const [isConnected, setIsConnected] = useState(false);
  const [now, setNow] = useState(new Date());
  const [outletId, setOutletId] = useState<string>(
    process.env.NEXT_PUBLIC_OUTLET_ID || '11111111-1111-1111-1111-111111111111'
  );
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const clockRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const suppressUntilRef = useRef(0);
  const fetchingRef = useRef(false); // Prevent concurrent fetches
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastOrderSnapshotRef = useRef<string>(''); // For diff-check

  // Suppress polling after local actions so optimistic updates aren't overwritten
  const suppressNextPoll = useCallback(() => {
    suppressUntilRef.current = Date.now() + SUPPRESS_DURATION;
  }, []);

  // Build a snapshot string — includes customer fields so updates to those trigger re-render
  const buildSnapshot = useCallback((orders: KdsOrder[]) => {
    return orders.map(o =>
      `${o.id}:${o.status}:${o.guestName || ''}:${o.guestPhone || ''}:${o.items.map(i => `${i.id}:${i.status}`).join(',')}`
    ).sort().join('|');
  }, []);

  // Safe fetch that prevents concurrent calls and respects suppress window
  const safeFetchAndDispatch = useCallback(async (force = false) => {
    if (!force && Date.now() < suppressUntilRef.current) return;
    if (fetchingRef.current) return; // Skip if already fetching

    fetchingRef.current = true;
    try {
      const orders = await fetchActiveOrders(outletId);
      // Only dispatch if we're still outside the suppress window
      // (a local action may have happened while we were fetching)
      if (force || Date.now() >= suppressUntilRef.current) {
        // Diff-check: only dispatch if data actually changed
        const snapshot = buildSnapshot(orders);
        if (snapshot !== lastOrderSnapshotRef.current) {
          lastOrderSnapshotRef.current = snapshot;
          dispatch({ type: 'SET_ORDERS', payload: orders });
        }
      }
      setIsConnected(true);
    } catch {
      setIsConnected(false);
    } finally {
      fetchingRef.current = false;
    }
  }, [dispatch, buildSnapshot, outletId]);

  // Debounced version for realtime events — collapses rapid changes into one fetch
  const debouncedFetch = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      safeFetchAndDispatch();
    }, 300);
  }, [safeFetchAndDispatch]);

  // Fetch real outlet ID from settings API
  useEffect(() => {
    fetch('/api/settings/payment')
      .then(r => r.json())
      .then(data => {
        if (data.outlet_id) setOutletId(data.outlet_id);
      })
      .catch(() => {}); // keep env fallback on error
  }, []);

  // Clock tick for elapsed time displays
  useEffect(() => {
    clockRef.current = setInterval(() => setNow(new Date()), CLOCK_INTERVAL);
    return () => {
      if (clockRef.current) clearInterval(clockRef.current);
    };
  }, []);

  // Initial fetch
  useEffect(() => {
    let mounted = true;

    async function loadOrders() {
      dispatch({ type: 'SET_LOADING', payload: true });
      try {
        const orders = await fetchActiveOrders(outletId);
        if (mounted) {
          dispatch({ type: 'SET_ORDERS', payload: orders });
          setIsConnected(true);
        }
      } catch {
        if (mounted) setIsConnected(false);
      }
    }

    loadOrders();
    return () => { mounted = false; };
  }, [dispatch, outletId]);

  // Supabase realtime subscription for order changes
  useEffect(() => {
    const channel = supabase
      .channel('kds-orders-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `outlet_id=eq.${outletId}`,
        },
        () => { debouncedFetch(); }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'order_items',
        },
        () => { debouncedFetch(); }
      )
      .subscribe((status) => {
        setIsConnected(status === 'SUBSCRIBED');
      });

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      supabase.removeChannel(channel);
    };
  }, [debouncedFetch, outletId]);

  // Polling fallback in case realtime misses events
  useEffect(() => {
    pollRef.current = setInterval(() => {
      safeFetchAndDispatch();
    }, POLL_INTERVAL);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [safeFetchAndDispatch]);

  return (
    <KdsSocketContext.Provider value={{ isConnected, state, dispatch, now, suppressNextPoll }}>
      {children}
    </KdsSocketContext.Provider>
  );
}

export function useKdsSocket(): KdsSocketContextValue {
  const ctx = useContext(KdsSocketContext);
  if (!ctx) {
    throw new Error('useKdsSocket must be used within a KdsSocketProvider');
  }
  return ctx;
}
