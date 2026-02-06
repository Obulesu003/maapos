'use client';

import { useState, useEffect, useCallback } from 'react';
import { getKdsOrders, updateKdsOrderStatus, KdsOrder } from '../../lib/api';
import { useWebSocket } from '../../lib/websocket-context';
import { useNotifications } from '../../lib/notification-context';

type Station = 'all' | 'hot' | 'cold' | 'bar' | 'prep';

// Add new type for transformations
interface OrderCardProps {
  order: KdsOrder;
  onBumpItem: (orderId: string, itemId: string) => void;
  onBumpOrder: (orderId: string) => void;
  getElapsedTime: (createdAt: string) => string;
  getTimeColor: (createdAt: string) => string;
}

export default function KDSPage() {
  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [selectedStation, setSelectedStation] = useState<Station>('all');
  const [isLoading, setIsLoading] = useState(true);

  // Real-time hooks
  const { isConnected, lastMessage } = useWebSocket();
  const { playSound } = useNotifications();

  const loadOrders = useCallback(async () => {
    try {
      const data = await getKdsOrders(selectedStation === 'all' ? undefined : selectedStation);
      setOrders(data);
    } catch (error) {
      console.error('Failed to load KDS orders:', error);
    } finally {
      setIsLoading(false);
    }
  }, [selectedStation]);

  // Initial Load
  useEffect(() => {
    loadOrders();
    const intervalTime = isConnected ? 60000 : 10000;
    const interval = setInterval(loadOrders, intervalTime);
    return () => clearInterval(interval);
  }, [loadOrders, isConnected]);

  // Handle WebSocket messages
  useEffect(() => {
    if (!lastMessage) return;

    if (lastMessage.type === 'NEW_ORDER') {
      playSound('new_order');
      const newOrder = lastMessage.payload;

      setOrders(prev => {
        if (prev.find(o => o.id === newOrder.id)) return prev;

        // Mock transformation
        const transformedOrder: KdsOrder = {
          id: newOrder.id,
          orderNumber: newOrder.orderNumber || prev.length + 1001,
          tableNumber: newOrder.tableId,
          items: newOrder.items?.map((i: any) => ({
            id: `item-${Date.now()}-${Math.random()}`,
            productName: i.productName,
            quantity: i.quantity,
            station: 'hot',
            status: 'pending'
          })) || [],
          createdAt: newOrder.timestamp || new Date().toISOString(),
          priority: 'normal'
        };

        return [...prev, transformedOrder];
      });
    } else if (lastMessage.type === 'ORDER_STATUS_CHANGE') {
      loadOrders();
    }
  }, [lastMessage, playSound, loadOrders]);

  async function handleBumpItem(orderId: string, itemId: string) {
    try {
      setOrders(prev => prev.map(o => {
        if (o.id === orderId) {
          return {
            ...o,
            items: o.items.map(i => i.id === itemId ? { ...i, status: 'ready' as const } : i)
          };
        }
        return o;
      }));
      await updateKdsOrderStatus(orderId, itemId, 'ready');
    } catch (error) {
      loadOrders();
    }
  }

  async function handleBumpOrder(orderId: string) {
    try {
      setOrders(prev => prev.map(o => {
        if (o.id === orderId) {
          return {
            ...o,
            items: o.items.map(i => ({ ...i, status: 'ready' as const }))
          };
        }
        return o;
      }));

      const order = orders.find(o => o.id === orderId);
      if (order) {
        await Promise.all(
          order.items
            .filter(item => item.status !== 'ready')
            .map(item => updateKdsOrderStatus(orderId, item.id, 'ready'))
        );
      }
    } catch (error) {
      loadOrders();
    }
  }

  function getElapsedTime(createdAt: string) {
    const created = new Date(createdAt);
    const now = new Date();
    const diffMs = now.getTime() - created.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m`;
    return `${Math.floor(diffMins / 60)}h ${diffMins % 60}m`;
  }

  function getTimeColor(createdAt: string) {
    const created = new Date(createdAt);
    const now = new Date();
    const diffMins = Math.floor((now.getTime() - created.getTime()) / 60000);
    if (diffMins < 5) return 'text-emerald-400';
    if (diffMins < 10) return 'text-amber-400';
    return 'text-red-400';
  }

  const stations: { id: Station; label: string; icon: string }[] = [
    { id: 'all', label: 'All', icon: '📋' },
    { id: 'hot', label: 'Hot Kitchen', icon: '🔥' },
    { id: 'cold', label: 'Cold Kitchen', icon: '❄️' },
    { id: 'bar', label: 'Bar', icon: '🍹' },
    { id: 'prep', label: 'Prep', icon: '🥗' },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-950">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold text-white">
            Kitchen Display
            {isConnected ? (
              <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" title="Connected"></span>
            ) : (
              <span className="w-3 h-3 rounded-full bg-red-500" title="Disconnected"></span>
            )}
          </h1>
          <p className="text-slate-400 mt-1">{orders.length} active orders</p>
        </div>

        <div className="flex items-center gap-4">
          <button onClick={loadOrders} className="px-4 py-2 bg-slate-800 rounded-lg text-white hover:bg-slate-700">
            Refresh Now
          </button>
        </div>
      </div>

      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {stations.map(station => (
          <button
            key={station.id}
            onClick={() => setSelectedStation(station.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-all ${selectedStation === station.id ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
              }`}
          >
            <span>{station.icon}</span>
            {station.label}
          </button>
        ))}
      </div>

      {orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-500">
          <span className="text-6xl mb-4">👨‍🍳</span>
          <p className="text-xl">No pending orders</p>
          <p className="text-sm">Orders will appear here automatically</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {orders.map(order => (
            <OrderCard
              key={order.id}
              order={order}
              onBumpItem={handleBumpItem}
              onBumpOrder={handleBumpOrder}
              getElapsedTime={getElapsedTime}
              getTimeColor={getTimeColor}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function OrderCard({ order, onBumpItem, onBumpOrder, getElapsedTime, getTimeColor }: OrderCardProps) {
  const [selectedItems, setSelectedItems] = useState<string[]>([]);

  // Initialize all items as selected by default for quick acceptance
  useEffect(() => {
    setSelectedItems(order.items.map(i => i.id));
  }, [order.items]);

  const toggleItem = (itemId: string) => {
    setSelectedItems(prev =>
      prev.includes(itemId) ? prev.filter(id => id !== itemId) : [...prev, itemId]
    );
  };

  const pendingItems = order.items.filter(item => item.status !== 'ready');
  const allReady = pendingItems.length === 0;
  const [isNew, setIsNew] = useState(false);

  useEffect(() => {
    const isRecent = (new Date().getTime() - new Date(order.createdAt).getTime()) < 10000;
    if (isRecent) {
      setIsNew(true);
      const t = setTimeout(() => setIsNew(false), 2000);
      return () => clearTimeout(t);
    }
  }, [order.createdAt]);

  // WhatsApp Link Generator
  const sendWhatsApp = () => {
    // Assuming we have a guestPhone prop or we need to update the KdsOrder type to include it
    // For now, let's look for it or fallback
    const phone = (order as any).guestPhone || (order as any).customerPhone;
    if (!phone) return;

    const itemsList = order.items.map(i => `${i.quantity}x ${i.productName}`).join('%0A');
    const text = `*Order Update #${order.orderNumber}*%0A%0AYour order is confirmed!%0A%0AItems:%0A${itemsList}%0A%0AThank you!`;
    window.open(`https://wa.me/${phone}?text=${text}`, '_blank');
  };

  const hasPhone = !!((order as any).guestPhone || (order as any).customerPhone);

  return (
    <div className={`bg-slate-900 rounded-xl border-2 overflow-hidden transition-all duration-500 ${isNew ? 'scale-105 ring-4 ring-emerald-500' : ''} ${order.priority === 'rush' ? 'border-red-500' : 'border-slate-800'}`}>
      <div className={`p-3 flex items-center justify-between ${order.priority === 'rush' ? 'bg-red-500/20' : 'bg-slate-800'}`}>
        <div className="flex items-center gap-3">
          <span className="text-2xl font-bold text-white">#{order.orderNumber}</span>
          {order.tableNumber ? (
            <span className="bg-slate-700 px-2 py-1 rounded text-sm text-white">Table {order.tableNumber}</span>
          ) : (
            <span className="bg-emerald-900/50 text-emerald-400 px-2 py-1 rounded text-sm font-bold border border-emerald-500/30">Guest Order</span>
          )}
        </div>
        <div className={`text-lg font-bold ${getTimeColor(order.createdAt)}`}>
          {getElapsedTime(order.createdAt)}
        </div>
      </div>

      <div className="p-3 space-y-2">
        {order.items.map(item => (
          <div key={item.id} className={`flex items-start gap-3 p-2 rounded-lg transition-colors ${item.status === 'ready' ? 'bg-emerald-500/20' : selectedItems.includes(item.id) ? 'bg-slate-800' : 'bg-red-900/10 opacity-60'}`}>

            {/* Partial Acceptance Checkbox (only for pending items) */}
            {item.status !== 'ready' && (
              <input
                type="checkbox"
                checked={selectedItems.includes(item.id)}
                onChange={() => toggleItem(item.id)}
                className="mt-1.5 w-4 h-4 rounded border-slate-600 bg-slate-700 text-indigo-600 focus:ring-indigo-500"
              />
            )}

            <span className={`text-lg font-bold ${item.status === 'ready' ? 'text-emerald-400' : 'text-white'}`}>
              {item.quantity}x
            </span>
            <div className="flex-1">
              <p className={`font-medium ${item.status === 'ready' ? 'text-emerald-400 line-through' : 'text-white'}`}>
                {item.productName}
              </p>
              {item.modifiers && item.modifiers.length > 0 && (
                <p className="text-xs text-slate-500">{item.modifiers.join(', ')}</p>
              )}
              {item.notes && <p className="text-xs text-amber-400 mt-1">📝 {item.notes}</p>}
            </div>
            {item.status !== 'ready' && (
              <button
                onClick={() => onBumpItem(order.id, item.id)}
                className={`px-2 py-1 text-xs rounded hover:opacity-80 ${selectedItems.includes(item.id) ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-400'}`}
                disabled={!selectedItems.includes(item.id)}
              >
                Done
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="p-3 border-t border-slate-800 space-y-2">
        {/* WhatsApp Button */}
        {hasPhone && (
          <button
            onClick={sendWhatsApp}
            className="w-full py-2 bg-green-600/20 text-green-400 border border-green-500/30 hover:bg-green-600/30 rounded-lg text-sm font-bold flex items-center justify-center gap-2"
          >
            <span>📱</span> Send to WhatsApp
          </button>
        )}

        <button onClick={() => onBumpOrder(order.id)} disabled={allReady} className={`w-full py-3 rounded-lg font-bold transition-all ${allReady ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-white hover:bg-emerald-600'}`}>
          {allReady ? '✅ Order Complete' : 'Bump All Selected'}
        </button>
      </div>
    </div>
  );
}
