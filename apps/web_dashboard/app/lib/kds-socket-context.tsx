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

const OUTLET_ID = '11111111-1111-1111-1111-111111111111';
const POLL_INTERVAL = 10000; // 10s (was 5s — less aggressive to avoid overwriting optimistic updates)
const CLOCK_INTERVAL = 1000;
const SUPPRESS_DURATION = 3000; // Skip polls for 3s after a local action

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

function mapOrder(raw: any): KdsOrder {
  // Map items and filter out KDS-excluded items (station === 'none')
  const allItems = mapOrderItems(raw.order_items || raw.items || []);
  const filteredItems = allItems.filter((item) => item.station !== 'none');

  return {
    id: raw.id,
    orderNumber: raw.order_number || raw.orderNumber || 0,
    tableNumber: raw.table_number || raw.tableNumber || undefined,
    items: filteredItems,
    createdAt: raw.created_at || raw.createdAt || new Date().toISOString(),
    status: raw.status || 'active',
    priority: raw.priority || 'normal',
  };
}

async function fetchActiveOrders(): Promise<KdsOrder[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*, products(kitchen_station))')
    .eq('outlet_id', OUTLET_ID)
    .in('status', ['pending', 'preparing', 'ready', 'active', 'in_progress'])
    .order('created_at', { ascending: true })
    .limit(100);

  if (error) {
    console.error('[KdsSocket] Failed to fetch orders:', error);
    return [];
  }

  return (data || []).map(mapOrder);
}

interface KdsSocketProviderProps {
  station?: string;
  children: ReactNode;
}

export function KdsSocketProvider({ station = 'all', children }: KdsSocketProviderProps) {
  const [state, dispatch] = useKdsReducer();
  const [isConnected, setIsConnected] = useState(false);
  const [now, setNow] = useState(new Date());
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const clockRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const suppressUntilRef = useRef(0);

  // Suppress polling after local actions so optimistic updates aren't overwritten
  const suppressNextPoll = useCallback(() => {
    suppressUntilRef.current = Date.now() + SUPPRESS_DURATION;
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
      const orders = await fetchActiveOrders();
      if (mounted) {
        dispatch({ type: 'SET_ORDERS', payload: orders });
        setIsConnected(true);
      }
    }

    loadOrders();
    return () => { mounted = false; };
  }, [dispatch]);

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
          filter: `outlet_id=eq.${OUTLET_ID}`,
        },
        async () => {
          // On any order change, refetch all active orders
          // But respect the suppress window for local changes
          if (Date.now() < suppressUntilRef.current) return;
          const orders = await fetchActiveOrders();
          dispatch({ type: 'SET_ORDERS', payload: orders });
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'order_items',
        },
        async () => {
          // On any item change, refetch all active orders
          if (Date.now() < suppressUntilRef.current) return;
          const orders = await fetchActiveOrders();
          dispatch({ type: 'SET_ORDERS', payload: orders });
        }
      )
      .subscribe((status) => {
        setIsConnected(status === 'SUBSCRIBED');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [dispatch]);

  // Polling fallback in case realtime misses events
  useEffect(() => {
    pollRef.current = setInterval(async () => {
      // Skip poll if we recently did a local action (optimistic update in progress)
      if (Date.now() < suppressUntilRef.current) return;

      const orders = await fetchActiveOrders();
      dispatch({ type: 'SET_ORDERS', payload: orders });
    }, POLL_INTERVAL);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [dispatch]);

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
