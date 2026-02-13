import type { KdsOrder } from '../../lib/kds-types';

export default function KdsPrintSlip({ order }: { order: KdsOrder | null }) {
  if (!order) return null;

  return (
    <div className="hidden print:block font-mono text-black p-4 w-[80mm]">
      <div className="text-center border-b border-black pb-2 mb-2">
        <h2 className="text-2xl font-bold">KOT #{order.orderNumber}</h2>
        {order.tableNumber && <p className="text-xl">Table: {order.tableNumber}</p>}
        <p className="text-sm">{new Date(order.createdAt).toLocaleTimeString()}</p>
        <p className="text-sm">{order.priority === 'rush' ? '*** RUSH ***' : 'Normal'}</p>
      </div>

      <div className="space-y-2">
        {order.items.map((item, idx) => (
          <div key={idx} className="border-b border-dashed border-black pb-1">
             <div className="flex justify-between font-bold text-lg">
                <span>{item.quantity} x {item.productName}</span>
             </div>
             {item.modifiers && item.modifiers.length > 0 && (
                 <div className="text-sm pl-4">
                    {item.modifiers.join(', ')}
                 </div>
             )}
             {item.notes && (
                 <div className="text-sm pl-4 italic">
                    Note: {item.notes}
                 </div>
             )}
          </div>
        ))}
      </div>

      <div className="mt-4 text-center text-xs border-t border-black pt-2">
         printed from KDS
      </div>
    </div>
  );
}
