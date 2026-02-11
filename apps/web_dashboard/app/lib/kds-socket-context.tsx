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
import { io, Socket } from 'socket.io-client';
import { KDS_EVENTS } from './kds-types';
import type { KdsOrder, KdsOrderItem } from './kds-types';
import { useKdsReducer, type KdsState, type KdsDispatch } from './useKdsReducer';
import { getKdsOrders } from './api';

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:7071';
const POLL_INTERVAL = 10_000; // 10 seconds fallback polling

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
  const socketRef = useRef<Socket | null>(null);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const prevStationRef = useRef<string | undefined>(station);

  // Fetch orders via REST (initial load + fallback polling)
  const fetchOrders = useCallback(async () => {
    try {
      const orders = await getKdsOrders(station === 'all' ? undefined : station);
      dispatch({ type: 'SET_ORDERS', payload: orders });
    } catch (err) {
      console.error('[KDS Socket] Failed to fetch orders:', err);
      // Set loading to false even on error to prevent infinite loading
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [station, dispatch]);

  // Start/stop fallback polling based on connection status
  useEffect(() => {
    if (isConnected) {
      // Connected via Socket.IO -- stop polling
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    } else {
      // Disconnected -- start fallback polling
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

  // Connect Socket.IO
  useEffect(() => {
    const token =
      typeof window !== 'undefined'
        ? (localStorage.getItem('maa_token') || localStorage.getItem('token'))
        : null;

    const socket = io(SOCKET_URL, {
      auth: { token: token || '' },
      query: { station: station || 'all' },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 30000,
      reconnectionAttempts: Infinity,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('[KDS Socket] Connected:', socket.id);
      setIsConnected(true);
      // Fetch initial orders on connect
      fetchOrders();
    });

    socket.on('disconnect', (reason) => {
      console.log('[KDS Socket] Disconnected:', reason);
      setIsConnected(false);
    });

    socket.on('connect_error', (err) => {
      console.error('[KDS Socket] Connection error:', err.message);
      setIsConnected(false);
    });

    // KDS event handlers
    socket.on(KDS_EVENTS.NEW_ORDER, (order: KdsOrder) => {
      dispatch({ type: 'ADD_ORDER', payload: order });
    });

    socket.on(
      KDS_EVENTS.ITEM_UPDATE,
      (data: { orderId: string; itemId: string; status: KdsOrderItem['status'] }) => {
        dispatch({ type: 'UPDATE_ITEM', payload: data });
      }
    );

    socket.on(KDS_EVENTS.ORDER_COMPLETE, (data: { orderId: string }) => {
      dispatch({ type: 'REMOVE_ORDER', payload: data });
    });

    socket.on(KDS_EVENTS.ORDER_CANCEL, (data: { orderId: string }) => {
      dispatch({ type: 'REMOVE_ORDER', payload: data });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [dispatch, fetchOrders, station]);

  // Handle station changes -- leave old room, join new room
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !socket.connected) return;

    const prev = prevStationRef.current;
    if (prev === station) return;

    // Leave old room and join new via reconnect with updated query
    // Socket.IO doesn't have a native room-switch from client, so we
    // emit a custom event the server can handle, or reconnect.
    // Simplest approach: disconnect and reconnect with new query params.
    socket.disconnect();
    socket.io.opts.query = { station: station || 'all' };
    socket.connect();

    prevStationRef.current = station;
  }, [station]);

  return (
    <KdsSocketContext.Provider value={{ isConnected, state, dispatch }}>
      {children}
    </KdsSocketContext.Provider>
  );
}
