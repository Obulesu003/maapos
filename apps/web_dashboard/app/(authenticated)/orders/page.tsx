'use client';

import { useState, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { getOrders, Order } from '../../lib/api';
import ReceiptPreview from '../../components/ReceiptPreview';
import { ReceiptData } from '../../lib/print-service';

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:7071';

export default function OrderHistoryPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [filterStatus, setFilterStatus] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showReceipt, setShowReceipt] = useState(false);
  const [readyOrderIds, setReadyOrderIds] = useState<Set<string>>(new Set());
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    loadOrders();
  }, []);

  // Subscribe to kds:order_complete events via Socket.IO
  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

    const socket = io(SOCKET_URL, {
      auth: { token: token || '' },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 2000,
    });

    socketRef.current = socket;

    socket.on('kds:order_complete', (data: { orderId: string }) => {
      // Mark this order as ready in local state
      setReadyOrderIds(prev => new Set(prev).add(data.orderId));
      // Update the order status in the orders list
      setOrders(prev => prev.map(o =>
        o.id === data.orderId ? { ...o, status: 'ready' } : o
      ));
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  async function loadOrders() {
    try {
      setIsLoading(true);
      const data = await getOrders();
      setOrders(data);
    } catch (error) {
      console.error('Failed to load orders:', error);
      // Mock data
      setOrders([
        {
          id: '1',
          orderNumber: 1001,
          tableId: 't1',
          orderType: 'dine_in',
          status: 'completed',
          items: [
            { productId: 'p1', productName: 'Butter Chicken', quantity: 2, unitPrice: 320 },
            { productId: 'p2', productName: 'Naan', quantity: 4, unitPrice: 40 },
          ],
          subtotal: 800,
          tax: 40,
          discount: 50,
          total: 790,
          createdAt: new Date().toISOString()
        },
        {
          id: '2',
          orderNumber: 1002,
          orderType: 'takeaway',
          status: 'completed',
          items: [
            { productId: 'p3', productName: 'Biryani', quantity: 1, unitPrice: 280 },
          ],
          subtotal: 280,
          tax: 14,
          discount: 0,
          total: 294,
          createdAt: new Date(Date.now() - 3600000).toISOString()
        },
        {
          id: '3',
          orderNumber: 1003,
          orderType: 'dine_in',
          status: 'pending',
          items: [
            { productId: 'p4', productName: 'Paneer Tikka', quantity: 1, unitPrice: 220 },
            { productId: 'p5', productName: 'Dal Makhani', quantity: 1, unitPrice: 180 },
          ],
          subtotal: 400,
          tax: 20,
          discount: 0,
          total: 420,
          createdAt: new Date(Date.now() - 1800000).toISOString()
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  function getStatusColor(status: string) {
    switch (status) {
      case 'completed': return 'bg-emerald-500/20 text-emerald-400';
      case 'ready': return 'bg-green-500/20 text-green-400 animate-pulse';
      case 'pending': return 'bg-amber-500/20 text-amber-400';
      case 'cancelled': return 'bg-red-500/20 text-red-400';
      case 'preparing': return 'bg-blue-500/20 text-blue-400';
      default: return 'bg-slate-500/20 text-slate-400';
    }
  }

  function getOrderTypeIcon(type: string) {
    switch (type) {
      case 'dine_in': return '🍽️';
      case 'takeaway': return '🥡';
      case 'delivery': return '🛵';
      case 'aggregator': return '📱';
      default: return '📋';
    }
  }

  const filteredOrders = orders.filter(order => {
    const matchesStatus = !filterStatus || order.status === filterStatus;
    const matchesSearch = !searchQuery ||
      order.orderNumber.toString().includes(searchQuery) ||
      order.items.some(i => i.productName.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesStatus && matchesSearch;
  });

  const statuses = ['pending', 'preparing', 'ready', 'completed', 'cancelled'];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  return (
    <div className="p-6 min-h-screen bg-slate-950">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Order History</h1>
          <p className="text-slate-400 mt-1">{orders.length} orders today</p>
        </div>
        <button
          onClick={loadOrders}
          className="px-4 py-2 bg-slate-800 rounded-lg text-white hover:bg-slate-700"
        >
          🔄 Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-4 mb-6">
        <div className="flex-1">
          <input
            type="text"
            placeholder="Search orders..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
          />
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setFilterStatus(null)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${!filterStatus ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'
              }`}
          >
            All
          </button>
          {statuses.map(status => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`px-4 py-2 rounded-lg text-sm font-medium capitalize ${filterStatus === status ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'
                }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Orders Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredOrders.map(order => (
          <div
            key={order.id}
            onClick={() => setSelectedOrder(order)}
            className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden hover:border-slate-700 cursor-pointer transition-all"
          >
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{getOrderTypeIcon(order.orderType)}</span>
                <div>
                  <p className="font-bold text-white">#{order.orderNumber}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(order.createdAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </p>
                </div>
              </div>
              <span className={`px-2 py-1 rounded text-xs font-medium capitalize ${getStatusColor(order.status)}`}>
                {order.status}
              </span>
            </div>
            <div className="p-4">
              <div className="space-y-1 mb-3">
                {order.items.slice(0, 3).map((item, idx) => (
                  <p key={idx} className="text-sm text-slate-400">
                    {item.quantity}x {item.productName}
                  </p>
                ))}
                {order.items.length > 3 && (
                  <p className="text-sm text-slate-500">+{order.items.length - 3} more items</p>
                )}
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                <span className="text-slate-400">{order.items.length} items</span>
                <span className="text-lg font-bold text-indigo-400">₹{order.total}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {filteredOrders.length === 0 && (
        <div className="text-center py-12">
          <p className="text-slate-500">No orders found</p>
        </div>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-slate-800 max-h-[90vh] overflow-auto">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between sticky top-0 bg-slate-900">
              <h2 className="text-lg font-bold text-white">Order #{selectedOrder.orderNumber}</h2>
              <button onClick={() => setSelectedOrder(null)} className="text-slate-500 hover:text-white">✕</button>
            </div>

            <div className="p-4 space-y-4">
              {/* Order Info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-800 rounded-lg p-3">
                  <p className="text-xs text-slate-500">Type</p>
                  <p className="text-white capitalize">{selectedOrder.orderType.replace('_', ' ')}</p>
                </div>
                <div className="bg-slate-800 rounded-lg p-3">
                  <p className="text-xs text-slate-500">Status</p>
                  <p className={`capitalize ${selectedOrder.status === 'completed' ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {selectedOrder.status}
                  </p>
                </div>
              </div>

              {/* Items */}
              <div>
                <p className="text-sm text-slate-400 mb-2">Items</p>
                <div className="space-y-2">
                  {selectedOrder.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between bg-slate-800 rounded-lg p-3">
                      <div>
                        <p className="text-white">{item.productName}</p>
                        <p className="text-xs text-slate-500">Qty: {item.quantity} × ₹{item.unitPrice}</p>
                      </div>
                      <p className="text-white font-medium">₹{item.unitPrice * item.quantity}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totals */}
              <div className="bg-slate-800 rounded-lg p-4 space-y-2">
                <div className="flex justify-between text-slate-400">
                  <span>Subtotal</span>
                  <span>₹{selectedOrder.subtotal}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Tax</span>
                  <span>₹{selectedOrder.tax}</span>
                </div>
                {selectedOrder.discount > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Discount</span>
                    <span>-₹{selectedOrder.discount}</span>
                  </div>
                )}
                <div className="flex justify-between text-white font-bold pt-2 border-t border-slate-700">
                  <span>Total</span>
                  <span>₹{selectedOrder.total}</span>
                </div>
              </div>

              {/* Timestamp */}
              <p className="text-center text-sm text-slate-500">
                {new Date(selectedOrder.createdAt).toLocaleString('en-IN')}
              </p>
            </div>

            <div className="p-4 border-t border-slate-800 flex gap-2">
              <button className="flex-1 py-2 bg-slate-800 rounded-lg text-white">
                🖨️ Reprint
              </button>
              <button className="flex-1 py-2 bg-indigo-600 rounded-lg text-white">
                📧 Email Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
