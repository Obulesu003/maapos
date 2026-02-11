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
import { getKdsOrders } from './api';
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

export function KdsSocketProvider({ children, station }: KdsSocketProviderProps) {
  const [isConnected, setIsConnected] = useState(false);
  const [state, dispatch] = useKdsReducer();
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch orders using the shared getKdsOrders from api.ts
  const fetchOrders = useCallback(async () => {
    try {
      const stationFilter = station === 'all' ? undefined : station;
      console.log('[KDS] Fetching orders, station:', stationFilter);
      const orders = await getKdsOrders(stationFilter);
      console.log('[KDS] Received orders:', orders.length, orders);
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

    // Subscribe to real-time changes on order_items and orders tables
    const channel = supabase
      .channel('kds-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'order_items' },
        () => {
          console.log('[KDS Realtime] order_items changed, refetching...');
          fetchOrders();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => {
          console.log('[KDS Realtime] orders changed, refetching...');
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

  return (
    <KdsSocketContext.Provider value={{ isConnected, state, dispatch }}>
      {children}
    </KdsSocketContext.Provider>
  );
}
