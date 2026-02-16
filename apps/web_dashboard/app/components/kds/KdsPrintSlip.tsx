'use client';

export default function KdsPrintSlip({ order }: { order: any }) {
  if (!order) return null;

  return (
    <div className="p-4 bg-white text-black w-[80mm]">
      <div className="text-center mb-4">
        <h1 className="text-2xl font-bold">Kitchen Order</h1>
        <p className="text-lg">#{order.orderNumber}</p>
        {order.tableNumber && <p>Table: {order.tableNumber}</p>}
        <p className="text-sm">{new Date().toLocaleString()}</p>
      </div>

      <div className="border-t-2 border-dashed border-black my-2" />

      <div className="space-y-2">
        {order.items?.map((item: any, idx: number) => (
          <div key={idx} className="flex justify-between">
            <div>
              <span className="font-bold">{item.quantity}x</span> {item.productName}
              {item.modifiers?.length > 0 && (
                <div className="text-sm pl-4">
                  {item.modifiers.map((m: any) => m.name).join(', ')}
                </div>
              )}
              {item.notes && <div className="text-sm pl-4 italic">Note: {item.notes}</div>}
            </div>
          </div>
        ))}
      </div>

      <div className="border-t-2 border-dashed border-black my-2" />

      <div className="text-center text-sm">
        <p>Priority: {order.priority || 'Normal'}</p>
      </div>
    </div>
  );
}
