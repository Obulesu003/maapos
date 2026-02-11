'use client';

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useCallback,
  useState,
  ReactNode,
} from 'react';
import { supabase } from './supabaseClient';
import type { KdsOrder, KdsOrderItem } from './kds-types';
import { useKdsReducer, type KdsState, type KdsDispatch } from './useKdsReducer';

const POLL_INTERVAL = 15_000; // 15s fallback polling

interface KdsSocketContextType {
  isConnected: boolean;
  state: KdsState;
  dispatch: KdsDispatch;
}

const KdsSocketContext = createContext<KdsSocketContextType | null>(null);

export function useKdsSocket() {
  const context = useContext(KdsSocketContext);
  if (!context) {
    throw new Error('useKdsSocket must be used within a KdsSocketProvider');
  }
  return context;
}

interface KdsSocketProviderProps {
  children: ReactNode;
  station?: string;
}

// Map DB row to KdsOrder + KdsOrderItem
function mapDbToKdsOrders(rows: any[]): KdsOrder[] {
  const orderMap = new Map<string, KdsOrder>();

  for (const row of rows) {
    if (!orderMap.has(row.id)) {
      orderMap.set(row.id, {
        id: row.id,
        orderNumber: row.order_number ?? 0,
        tableNumber: row.tables?.name ?? row.table_id ?? undefined,
        items: [],
        createdAt: row.created_at,
        priority: row.notes?.toLowerCase().includes('rush') ? 'rush' : 'normal',
      });
    }

    const order = orderMap.get(row.id)!;
    if (row.order_items) {
      const items = Array.isArray(row.order_items) ? row.order_items : [row.order_items];
      for (const item of items) {
        if (item && item.id) {
          order.items.push({
            id: item.id,
            productName: item.product_name ?? 'Unknown',
            quantity: item.quantity ?? 1,
            modifiers: item.modifiers ?? [],
            notes: item.notes ?? '',
            station: item.kitchen_station ?? 'default',
            status: mapKotStatus(item.kot_status),
          });
        }
      }
    }
  }

  return Array.from(orderMap.values()).filter(o => o.items.length > 0);
}

function mapKotStatus(dbStatus: string | null): KdsOrderItem['status'] {
  switch (dbStatus) {
    case 'preparing':
    case 'in-progress':
      return 'preparing';
    case 'ready':
    case 'bumped':
      return 'ready';
    default:
      return 'pending';
  }
}

async function fetchKdsOrdersFromSupabase(station?: string): Promise<KdsOrder[]> {
  // Fetch active orders with their items + table name
  let query = supabase
    .from('orders')
    .select(`
      id,
      order_number,
      table_id,
      notes,
      status,
      created_at,
      tables (name),
      order_items (
        id,
        product_name,
        quantity,
        kitchen_station,
        kot_status,
        notes,
        modifiers,
        station_id,
        started_at,
        bumped_at
      )
    `)
    .in('status', ['active', 'ready'])
    .order('created_at', { ascending: true });

  const { data, error } = await query;

  if (error) {
    console.error('[KDS Supabase] Fetch error:', error);
    throw error;
  }

  let orders = mapDbToKdsOrders(data || []);

  // Client-side station filter
  if (station && station !== 'all') {
    orders = orders
      .map((order) => ({
        ...order,
        items: order.items.filter((item) => item.station === station),
      }))
      .filter((order) => order.items.length > 0);
  }

  // Filter orders to only show items that are not yet "ready"
  orders = orders
    .map((order) => ({
      ...order,
      items: order.items.filter((item) => item.status !== 'ready'),
    }))
    .filter((order) => order.items.length > 0);

  return orders;
}

export function KdsSocketProvider({ children, station }: KdsSocketProviderProps) {
  const [isConnected, setIsConnected] = useState(false);
  const [state, dispatch] = useKdsReducer();
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const prevStationRef = useRef<string | undefined>(station);

  // Fetch orders from Supabase
  const fetchOrders = useCallback(async () => {
    try {
      const orders = await fetchKdsOrdersFromSupabase(
        station === 'all' ? undefined : station
      );
      dispatch({ type: 'SET_ORDERS', payload: orders });
    } catch (err) {
      console.error('[KDS] Failed to fetch orders:', err);
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [station, dispatch]);

  // Supabase Realtime subscription
  useEffect(() => {
    // Initial fetch
    fetchOrders();

    // Subscribe to real-time changes on order_items table
    const channel = supabase
      .channel('kds-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'order_items' },
        () => {
          // Refetch all KDS orders on any item change
          fetchOrders();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => {
          // Refetch when order status changes (new order, completed, etc.)
          fetchOrders();
        }
      )
      .subscribe((status) => {
        const connected = status === 'SUBSCRIBED';
        setIsConnected(connected);
        console.log('[KDS Realtime] Status:', status);
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchOrders]);

  // Fallback polling when not connected
  useEffect(() => {
    if (isConnected) {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    } else {
      if (!pollIntervalRef.current) {
        pollIntervalRef.current = setInterval(fetchOrders, POLL_INTERVAL);
      }
    }

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [isConnected, fetchOrders]);

  // Refetch when station changes
  useEffect(() => {
    if (prevStationRef.current !== station) {
      prevStationRef.current = station;
      fetchOrders();
    }
  }, [station, fetchOrders]);

  return (
    <KdsSocketContext.Provider value={{ isConnected, state, dispatch }}>
      {children}
    </KdsSocketContext.Provider>
  );
}
