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
  now: number; // Shared timestamp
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
  const [now, setNow] = useState(Date.now()); // Shared timer
  const pollRef = useRef<NodeJS.Timeout | null>(null);
  const realtimeWorking = useRef(false);

  // 1. Shared Timer: Tick every second (1000ms)
  useEffect(() => {
    const timerId = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(timerId);
  }, []);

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
        (payload) => {
          realtimeWorking.current = true;
          
          // Optimization: Handle Item Status Updates locally
          if (payload.eventType === 'UPDATE' && payload.new && payload.new.order_id && payload.new.id) {
             // Dispatch local update immediately
             dispatch({ 
                type: 'UPDATE_ITEM_STATUS', 
                payload: { 
                    orderId: payload.new.order_id, 
                    itemId: payload.new.id, 
                    status: payload.new.status as any 
                } 
             });
          } else {
             // For INSERT/DELETE or complex updates, refetch
             fetchOrders();
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        (payload) => {
          realtimeWorking.current = true;
          
          if (payload.eventType === 'UPDATE' && payload.new && payload.new.status === 'served') {
               // Handle cleanup of served orders
               dispatch({ type: 'REMOVE_ORDER', payload: { orderId: payload.new.id } });
          } else if (payload.eventType === 'DELETE' && payload.old && payload.old.id) {
               dispatch({ type: 'REMOVE_ORDER', payload: { orderId: payload.old.id } });
          } else {
               fetchOrders();
          }
        }
      )
      .subscribe((status) => {
        setIsConnected(status === 'SUBSCRIBED');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchOrders, dispatch]);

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
    <KdsSocketContext.Provider value={{ isConnected, state, dispatch, now }}>
      {children}
    </KdsSocketContext.Provider>
  );
}
