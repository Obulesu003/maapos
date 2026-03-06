'use client';

import { useState, useEffect, useCallback } from 'react';
import { getOrdersPaged, Page, Order } from '../../lib/api';
import { Pagination } from '../../components/Pagination';
import ReceiptPreview from '../../components/ReceiptPreview';
import { ReceiptData } from '../../lib/print-service';

const PAGE_SIZE = 30;

export default function OrderHistoryPage() {
  const [ordersPage, setOrdersPage] = useState<Page<Order> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [filterStatus, setFilterStatus] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showReceipt, setShowReceipt] = useState(false);
  const [page, setPage] = useState(1);

  const loadOrders = useCallback(async () => {
    try {
      setIsLoading(true);
      const result = await getOrdersPaged({
        status: filterStatus ?? undefined,
        page,
        pageSize: PAGE_SIZE,
      });
      setOrdersPage(result);
    } catch (error) {
      console.error('Failed to load orders:', error);
      // Mock data fallback
      setOrdersPage({
        items: [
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
        ],
        page: 1,
        pageSize: PAGE_SIZE,
        total: 3,
        totalPages: 1,
      });
    } finally {
      setIsLoading(false);
    }
  }, [filterStatus, page]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [filterStatus, searchQuery]);

  function getStatusColor(status: string) {
    switch (status) {
      case 'completed': return 'bg-emerald-500/20 text-emerald-400';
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

  const allItems = ordersPage?.items ?? [];

  const filteredOrders = allItems.filter(order => {
    const matchesSearch = !searchQuery ||
      order.orderNumber.toString().includes(searchQuery) ||
      order.items.some(i => i.productName.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSearch;
  });

  const statuses = ['pending', 'preparing', 'completed', 'cancelled'];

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
          <p className="text-slate-400 mt-1">{ordersPage?.total ?? 0} orders today</p>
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

      {/* Orders Table */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        <table className="w-full">
          <thead className="bg-slate-800 border-b border-slate-700">
            <tr>
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Order</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Type</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Status</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider hidden md:table-cell">Items</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Amount</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider hidden sm:table-cell">Time</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {filteredOrders.map(order => (
              <tr
                key={order.id}
                onClick={() => setSelectedOrder(order)}
                className="hover:bg-slate-800/60 cursor-pointer transition-colors"
              >
                <td className="px-4 py-3">
                  <span className="font-semibold text-white">#{order.orderNumber}</span>
                </td>
                <td className="px-4 py-3">
                  <span className="flex items-center gap-1.5 text-slate-300 text-sm">
                    <span>{getOrderTypeIcon(order.orderType)}</span>
                    <span className="capitalize hidden lg:inline">{order.orderType?.replace('_', ' ')}</span>
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded text-xs font-medium capitalize ${getStatusColor(order.status)}`}>
                    {order.status}
                  </span>
                </td>
                <td className="px-4 py-3 hidden md:table-cell">
                  <span className="text-slate-400 text-sm">
                    {order.items.slice(0, 2).map(i => i.productName).join(', ')}
                    {order.items.length > 2 && ` +${order.items.length - 2}`}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <span className="font-semibold text-indigo-400">₹{order.total.toLocaleString('en-IN')}</span>
                </td>
                <td className="px-4 py-3 text-right hidden sm:table-cell">
                  <span className="text-slate-500 text-sm">
                    {new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={(e) => { e.stopPropagation(); setSelectedOrder(order); }}
                    className="text-xs text-slate-500 hover:text-indigo-400 transition-colors"
                  >
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredOrders.length === 0 && (
          <div className="py-16 text-center">
            <p className="text-slate-500">No orders found</p>
          </div>
        )}

        {ordersPage && (
          <div className="px-4">
            <Pagination
              page={ordersPage.page}
              totalPages={ordersPage.totalPages}
              total={ordersPage.total}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>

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
