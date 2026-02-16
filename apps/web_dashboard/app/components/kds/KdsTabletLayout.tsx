'use client';

import type { KdsOrder } from '../../lib/useKdsReducer';
import type { KitchenStation } from './KdsStationBar';
import KdsOrderCard from './KdsOrderCard';

interface KdsTabletLayoutProps {
  orders: KdsOrder[];
  stations: any[];
  selectedStation: string;
  onSelectStation: (station: string) => void;
  isConnected: boolean;
  targetTatMinutes: number;
  onBumpItem: (orderId: string, itemId: string) => void;
  onBumpOrder: (orderId: string) => void;
  onRefresh: () => void;
  onPrint: (orderId: string) => void;
}

export default function KdsTabletLayout({
  orders,
  targetTatMinutes,
  onBumpItem,
  onBumpOrder,
  onPrint,
}: KdsTabletLayoutProps) {
  return (
    <div className="h-full p-4 overflow-y-auto">
      <div className="grid grid-cols-2 gap-4">
        {orders.map((order) => (
          <KdsOrderCard
            key={order.id}
            order={order}
            isSelected={false}
            selectedItemIndex={0}
            targetTatMinutes={targetTatMinutes}
            now={Date.now()}
            onBumpItem={onBumpItem}
            onBumpOrder={onBumpOrder}
            onPrint={onPrint}
          />
        ))}
      </div>
    </div>
  );
}
