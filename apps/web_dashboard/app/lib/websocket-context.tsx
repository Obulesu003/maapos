'use client';

import { createContext, useContext, useEffect, useState, useCallback, useRef, ReactNode } from 'react';

// WebSocket Message Types
type WsMessageType = 
  | 'CONNECT' 
  | 'PING' 
  | 'NEW_ORDER' 
  | 'ORDER_STATUS_CHANGE' 
  | 'KDS_REFRESH';

interface WsMessage {
  type: WsMessageType;
  payload?: any;
  timestamp?: string;
}

interface WebSocketContextType {
  isConnected: boolean;
  lastMessage: WsMessage | null;
  sendMessage: (type: WsMessageType, payload?: any) => void;
}

const WebSocketContext = createContext<WebSocketContextType | null>(null);

export function useWebSocket() {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocket must be used within a WebSocketProvider');
  }
  return context;
}

export function WebSocketProvider({ children }: { children: ReactNode }) {
  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<WsMessage | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();
  const heartbeatIntervalRef = useRef<NodeJS.Timeout>();
  
  // In a real implementation with Azure SignalR, we would use the SignalR client
  // For this implementation, we'll simulate the connection pattern matching the mobile app
  // which likely polls or uses a direct WS connection if available.
  
  const connect = useCallback(() => {
    // Simulate connection delay
    setTimeout(() => {
      setIsConnected(true);
      console.log('[WS] Connected to KDS Service');
      startHeartbeat();
    }, 1000);
  }, []);

  const disconnect = useCallback(() => {
    setIsConnected(false);
    stopHeartbeat();
    if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
  }, []);

  const startHeartbeat = () => {
    stopHeartbeat();
    heartbeatIntervalRef.current = setInterval(() => {
      // Send ping
      // In real app: ws.send(JSON.stringify({ type: 'PING' }));
    }, 30000);
  };

  const stopHeartbeat = () => {
    if (heartbeatIntervalRef.current) clearInterval(heartbeatIntervalRef.current);
  };

  const sendMessage = useCallback((type: WsMessageType, payload?: any) => {
    if (!isConnected) return;
    console.log('[WS] Sending:', type, payload);
    // In real app: ws.send(JSON.stringify({ type, payload }));
  }, [isConnected]);

  // Handle incoming messages (Simulated for now)
  useEffect(() => {
    if (!isConnected) return;

    // Simulate random incoming orders for KDS testing
    const randomOrderInterval = setInterval(() => {
      if (Math.random() > 0.7) { // 30% chance every 15s
        const mockOrderMsg: WsMessage = {
          type: 'NEW_ORDER',
          payload: {
            id: `ORD-${Date.now()}`,
            tableId: `t${Math.floor(Math.random() * 10) + 1}`,
            items: [
              { productName: 'Simulated Item', quantity: 1 }
            ]
          },
          timestamp: new Date().toISOString()
        };
        setLastMessage(mockOrderMsg);
      }
    }, 15000);

    return () => clearInterval(randomOrderInterval);
  }, [isConnected]);

  useEffect(() => {
    connect();
    return () => disconnect();
  }, [connect, disconnect]);

  return (
    <WebSocketContext.Provider value={{ isConnected, lastMessage, sendMessage }}>
      {children}
    </WebSocketContext.Provider>
  );
}
