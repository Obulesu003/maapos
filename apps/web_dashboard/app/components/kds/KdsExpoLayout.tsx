
'use client';

import { KdsOrder } from '../../lib/kds-types';
import KdsOrderCard from './KdsOrderCard';

interface KdsExpoLayoutProps {
  orders: KdsOrder[];
  onBumpItem: (orderId: string, itemId: string, status?: string) => void;
  onBumpOrder: (orderId: string) => void;
  onPrint: (orderId: string) => void;
  now: number;
}

export default function KdsExpoLayout({ orders, onBumpItem, onBumpOrder, onPrint, now }: KdsExpoLayoutProps) {
  // Expo View:
  // 1. Shows ALL active orders (no station filtering should happen before this).
  // 2. High density.
  // 3. Focus on "Ready to Serve".

  // Group by status? Or just list?
  // Let's do a horizontal scrolling list of order cards, but slightly smaller/dense.
  // And maybe a section for "Ready to Serve" vs "Cooking".

  const readyOrders = orders.filter(o => 
    o.items.every(i => i.status === 'ready') || o.status === 'ready'
  );
  
  const cookingOrders = orders.filter(o => !readyOrders.includes(o));

  return (
    <div className="h-full flex flex-col bg-slate-900 overflow-hidden">
      
      {/* Ready Section (High Priority) */}
      <div className="flex-none bg-green-900/20 border-b border-green-900/50 p-4">
         <h2 className="text-xl font-bold text-green-400 mb-2 flex items-center gap-2">
            <span>🍽️</span> Ready to Serve ({readyOrders.length})
         </h2>
         <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin scrollbar-thumb-green-700">
             {readyOrders.length === 0 && (
                 <div className="text-green-500/50 italic p-4">No orders waiting...</div>
             )}
             {readyOrders.map(order => (
                 <div key={order.id} className="min-w-[300px] max-w-[300px]">
                     <KdsOrderCard 
                        order={order} 
                        onBumpItem={onBumpItem} 
                        onBumpOrder={onBumpOrder}
                        onPrint={onPrint}
                        now={now}
                        isExpo={true}
                     />
                 </div>
             ))}
         </div>
      </div>

      {/* Cooking Section */}
      <div className="flex-1 p-4 overflow-y-auto bg-slate-900">
         <h2 className="text-xl font-bold text-slate-400 mb-4 flex items-center gap-2">
            <span>🔥</span> Cooking ({cookingOrders.length})
         </h2>
         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
             {cookingOrders.map(order => (
                <KdsOrderCard 
                    key={order.id}
                    order={order} 
                    onBumpItem={onBumpItem} 
                    onBumpOrder={onBumpOrder}
                    onPrint={onPrint}
                    now={now}
                    isExpo={false}
                />
             ))}
         </div>
      </div>

    </div>
  );
}
