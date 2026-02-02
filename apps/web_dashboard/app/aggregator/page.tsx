'use client';

import { useState, useEffect } from 'react';
import { getAggregatorOrders, updateAggregatorOrderStatus, AggregatorOrder } from '../lib/api';

export default function AggregatorPage() {
  const [orders, setOrders] = useState<AggregatorOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPlatform, setSelectedPlatform] = useState<string | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null);

  useEffect(() => {
    loadOrders();
    // Auto-refresh every 30 seconds
    const interval = setInterval(loadOrders, 30000);
    return () => clearInterval(interval);
  }, []);

  async function loadOrders() {
    try {
      const data = await getAggregatorOrders();
      setOrders(data);
    } catch (error) {
      console.error('Failed to load orders:', error);
      // Mock data for demo
      setOrders([
        {
          id: '1',
          platform: 'swiggy',
          externalOrderId: 'SW12345',
          customerName: 'John Doe',
          items: [
            { name: 'Butter Chicken', quantity: 1, price: 320 },
            { name: 'Naan', quantity: 2, price: 60 },
          ],
          total: 440,
          status: 'pending',
          createdAt: new Date(Date.now() - 5 * 60000).toISOString(),
        },
        {
          id: '2',
          platform: 'zomato',
          externalOrderId: 'ZM67890',
          customerName: 'Jane Smith',
          items: [
            { name: 'Paneer Tikka', quantity: 1, price: 280 },
            { name: 'Dal Makhani', quantity: 1, price: 220 },
          ],
          total: 550,
          status: 'accepted',
          createdAt: new Date(Date.now() - 15 * 60000).toISOString(),
        },
        {
          id: '3',
          platform: 'swiggy',
          externalOrderId: 'SW12346',
          customerName: 'Mike Johnson',
          items: [
            { name: 'Biryani', quantity: 2, price: 600 },
          ],
          total: 650,
          status: 'preparing',
          createdAt: new Date(Date.now() - 25 * 60000).toISOString(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleStatusUpdate(orderId: string, newStatus: string) {
    try {
      await updateAggregatorOrderStatus(orderId, newStatus);
      setOrders(orders.map(o => 
        o.id === orderId ? { ...o, status: newStatus as AggregatorOrder['status'] } : o
      ));
    } catch (error) {
      console.error('Failed to update order status:', error);
    }
  }

  function getPlatformColor(platform: string) {
    switch (platform) {
      case 'swiggy': return 'bg-orange-500';
      case 'zomato': return 'bg-red-500';
      default: return 'bg-slate-500';
    }
  }

  function getStatusColor(status: string) {
    switch (status) {
      case 'pending': return 'bg-amber-500/20 text-amber-400 border-amber-500';
      case 'accepted': return 'bg-blue-500/20 text-blue-400 border-blue-500';
      case 'preparing': return 'bg-indigo-500/20 text-indigo-400 border-indigo-500';
      case 'ready': return 'bg-emerald-500/20 text-emerald-400 border-emerald-500';
      case 'picked_up': return 'bg-slate-500/20 text-slate-400 border-slate-500';
      default: return 'bg-slate-500/20 text-slate-400 border-slate-500';
    }
  }

  function getElapsedTime(createdAt: string) {
    const created = new Date(createdAt);
    const now = new Date();
    const diffMins = Math.floor((now.getTime() - created.getTime()) / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    return `${Math.floor(diffMins / 60)}h ${diffMins % 60}m ago`;
  }

  const filteredOrders = orders.filter(order => {
    const matchesPlatform = !selectedPlatform || order.platform === selectedPlatform;
    const matchesStatus = !selectedStatus || order.status === selectedStatus;
    return matchesPlatform && matchesStatus;
  });

  const pendingCount = orders.filter(o => o.status === 'pending').length;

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
          <h1 className="text-3xl font-bold text-white">Aggregator Orders</h1>
          <p className="text-slate-400 mt-1">
            {orders.length} total orders | 
            <span className={pendingCount > 0 ? 'text-amber-400' : 'text-emerald-400'}>
              {' '}{pendingCount} pending
            </span>
          </p>
        </div>
        <button
          onClick={loadOrders}
          className="px-4 py-2 bg-slate-800 rounded-lg text-white hover:bg-slate-700"
        >
          🔄 Refresh
        </button>
      </div>

      {/* Pending Alert */}
      {pendingCount > 0 && (
        <div className="mb-6 p-4 bg-amber-500/20 border border-amber-500/50 rounded-xl animate-pulse">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🔔</span>
            <div>
              <p className="font-medium text-amber-400">New Orders Waiting!</p>
              <p className="text-sm text-amber-300">{pendingCount} orders need your attention</p>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-4 mb-6">
        <div className="flex gap-2">
          <button
            onClick={() => setSelectedPlatform(null)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              !selectedPlatform ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'
            }`}
          >
            All
          </button>
          <button
            onClick={() => setSelectedPlatform('swiggy')}
            className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 ${
              selectedPlatform === 'swiggy' ? 'bg-orange-600 text-white' : 'bg-slate-800 text-slate-400'
            }`}
          >
            🟠 Swiggy
          </button>
          <button
            onClick={() => setSelectedPlatform('zomato')}
            className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 ${
              selectedPlatform === 'zomato' ? 'bg-red-600 text-white' : 'bg-slate-800 text-slate-400'
            }`}
          >
            🔴 Zomato
          </button>
        </div>

        <select
          value={selectedStatus || ''}
          onChange={(e) => setSelectedStatus(e.target.value || null)}
          className="bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
        >
          <option value="">All Status</option>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="preparing">Preparing</option>
          <option value="ready">Ready</option>
          <option value="picked_up">Picked Up</option>
        </select>
      </div>

      {/* Orders Grid */}
      {filteredOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-500">
          <span className="text-6xl mb-4">📱</span>
          <p className="text-xl">No aggregator orders</p>
          <p className="text-sm">Orders from Swiggy/Zomato will appear here</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredOrders.map(order => (
            <div key={order.id} className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
              {/* Order Header */}
              <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full ${getPlatformColor(order.platform)} flex items-center justify-center text-white text-xs font-bold`}>
                    {order.platform === 'swiggy' ? 'S' : 'Z'}
                  </div>
                  <div>
                    <p className="font-bold text-white">#{order.externalOrderId}</p>
                    <p className="text-xs text-slate-500">{getElapsedTime(order.createdAt)}</p>
                  </div>
                </div>
                <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getStatusColor(order.status)}`}>
                  {order.status.replace('_', ' ')}
                </span>
              </div>

              {/* Customer */}
              <div className="p-4 border-b border-slate-800">
                <p className="text-slate-400 text-sm">Customer</p>
                <p className="text-white font-medium">{order.customerName}</p>
              </div>

              {/* Items */}
              <div className="p-4 space-y-2">
                {order.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between text-sm">
                    <span className="text-slate-400">{item.quantity}x {item.name}</span>
                    <span className="text-white">₹{item.price}</span>
                  </div>
                ))}
                <div className="pt-2 border-t border-slate-700 flex justify-between font-bold">
                  <span className="text-white">Total</span>
                  <span className="text-indigo-400">₹{order.total}</span>
                </div>
              </div>

              {/* Actions */}
              <div className="p-4 border-t border-slate-800 flex gap-2">
                {order.status === 'pending' && (
                  <>
                    <button
                      onClick={() => handleStatusUpdate(order.id, 'accepted')}
                      className="flex-1 py-2 bg-emerald-600 rounded-lg text-white font-medium hover:bg-emerald-500"
                    >
                      Accept
                    </button>
                    <button
                      onClick={() => handleStatusUpdate(order.id, 'rejected')}
                      className="py-2 px-4 bg-red-600 rounded-lg text-white font-medium hover:bg-red-500"
                    >
                      Reject
                    </button>
                  </>
                )}
                {order.status === 'accepted' && (
                  <button
                    onClick={() => handleStatusUpdate(order.id, 'preparing')}
                    className="flex-1 py-2 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500"
                  >
                    Start Preparing
                  </button>
                )}
                {order.status === 'preparing' && (
                  <button
                    onClick={() => handleStatusUpdate(order.id, 'ready')}
                    className="flex-1 py-2 bg-emerald-600 rounded-lg text-white font-medium hover:bg-emerald-500"
                  >
                    Mark Ready
                  </button>
                )}
                {order.status === 'ready' && (
                  <button
                    onClick={() => handleStatusUpdate(order.id, 'picked_up')}
                    className="flex-1 py-2 bg-slate-700 rounded-lg text-white font-medium hover:bg-slate-600"
                  >
                    Picked Up
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
