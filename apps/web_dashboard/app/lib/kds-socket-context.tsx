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

const POLL_FAST = 5_000;   // 5s when Realtime not confirmed
const POLL_SLOW = 10_000;  // 10s even when Realtime is active (safety net)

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
  const pollRef = useRef<NodeJS.Timeout | null>(null);
  const realtimeWorking = useRef(false);

  const fetchOrders = useCallback(async () => {
    try {
      const stationFilter = station === 'all' ? undefined : station;
      const orders = await getKdsOrders(stationFilter);
      dispatch({ type: 'SET_ORDERS', payload: orders });
    } catch (err) {
      console.error('[KDS] Failed to fetch orders:', err);
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [station, dispatch]);

  // Supabase Realtime subscription
  useEffect(() => {
    fetchOrders();

    const channel = supabase
      .channel('kds-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'order_items' },
        () => {
          realtimeWorking.current = true;
          fetchOrders();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => {
          realtimeWorking.current = true;
          fetchOrders();
        }
      )
      .subscribe((status) => {
        setIsConnected(status === 'SUBSCRIBED');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchOrders]);

  // ALWAYS poll — faster when Realtime isn't confirmed, slower as safety net
  useEffect(() => {
    const interval = realtimeWorking.current ? POLL_SLOW : POLL_FAST;

    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(fetchOrders, interval);

    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [fetchOrders, isConnected]);

  return (
    <KdsSocketContext.Provider value={{ isConnected, state, dispatch }}>
      {children}
    </KdsSocketContext.Provider>
  );
}
