'use client';

import { useState, useEffect } from 'react';
import { KdsOrder } from '../../lib/api';

// Reusing KdsOrder type for simplicity as it has similar structure to Held Order
// In real app, might reference a specific HeldOrder type
type HeldOrder = KdsOrder;

export default function HeldOrdersPage() {
  const [orders, setOrders] = useState<HeldOrder[]>([]);

  useEffect(() => {
    // Mock Load Held Orders
    setOrders([
      {
        id: 'h1',
        orderNumber: 1005,
        tableNumber: 'T5',
        priority: 'normal',
        createdAt: new Date().toISOString(),
        items: [
           { id: '1', productName: 'Paneer Butter Masala', quantity: 1, status: 'pending', station: 'hot' },
           { id: '2', productName: 'Naan', quantity: 2, status: 'pending', station: 'hot' }
        ]
      }
    ]);
  }, []);

  function handleRecall(order: HeldOrder) {
    // Navigate back to POS with this order
    // In real app: router.push(`/pos?recall=${order.id}`);
    alert(`Recalling Order #${order.orderNumber}`);
  }

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold text-white mb-6">Held Orders</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {orders.map(order => (
          <div key={order.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="flex justify-between items-center mb-4 border-b border-slate-800 pb-2">
              <span className="text-xl font-bold text-white">#{order.orderNumber}</span>
              <span className="text-slate-400">{new Date(order.createdAt).toLocaleTimeString()}</span>
            </div>
            
            <div className="space-y-2 mb-4">
              {order.items.map((item, i) => (
                <div key={i} className="flex justify-between text-slate-300">
                  <span>{item.quantity}x {item.productName}</span>
                </div>
              ))}
            </div>

            <button 
              onClick={() => handleRecall(order)}
              className="w-full py-3 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-500"
            >
              Recall Order
            </button>
          </div>
        ))}
      </div>
      
      {orders.length === 0 && (
         <div className="text-center text-slate-500 mt-20">
           <p>No held orders</p>
         </div>
      )}
    </div>
  );
}
