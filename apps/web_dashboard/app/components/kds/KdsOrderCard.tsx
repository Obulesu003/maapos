'use client';

import { Clock, Flame, Printer } from 'lucide-react';
import type { KdsOrder } from '../../lib/useKdsReducer';

interface KdsOrderCardProps {
  order: KdsOrder;
  isSelected: boolean;
  selectedItemIndex: number;
  targetTatMinutes: number;
  now: number;
  onBumpItem: (orderId: string, itemId: string) => void;
  onBumpOrder: (orderId: string) => void;
  onPrint: (orderId: string) => void;
}

export default function KdsOrderCard({
  order,
  isSelected,
  selectedItemIndex,
  targetTatMinutes,
  now,
  onBumpItem,
  onBumpOrder,
  onPrint,
}: KdsOrderCardProps) {
  const createdTime = new Date(order.createdAt).getTime();
  const elapsedMinutes = Math.floor((now - createdTime) / 60000);
  const isOverdue = elapsedMinutes > targetTatMinutes;
  const isRush = order.priority === 'high';

  const allReady = order.items.every(i => i.status === 'ready');
  const hasPending = order.items.some(i => i.status === 'pending');
  const hasPreparing = order.items.some(i => i.status === 'preparing');

  let borderColor = 'border-slate-700';
  let bgColor = 'bg-slate-900';

  if (allReady) {
    borderColor = 'border-green-500';
    bgColor = 'bg-green-500/10';
  } else if (isRush) {
    borderColor = 'border-red-500';
    bgColor = 'bg-red-500/10';
  } else if (isOverdue) {
    borderColor = 'border-orange-500';
    bgColor = 'bg-orange-500/10';
  }

  return (
    <div
      className={`${bgColor} border-2 ${borderColor} rounded-xl p-4 transition-all ${
        isSelected ? 'ring-4 ring-indigo-500' : ''
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="text-2xl font-bold text-white">#{order.orderNumber}</h3>
          {order.tableNumber && (
            <p className="text-sm text-slate-400">Table {order.tableNumber}</p>
          )}
          {order.orderType && (
            <span className={`text-xs font-bold px-2 py-0.5 rounded mt-1 inline-block ${
              order.orderType === 'delivery' ? 'bg-amber-500/20 text-amber-400' :
              order.orderType === 'guest' || order.orderType === 'takeaway' ? 'bg-cyan-500/20 text-cyan-400' :
              'bg-slate-700 text-slate-300'
            }`}>
              {order.orderType.toUpperCase()}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isRush && (
            <div className="bg-red-500 px-2 py-1 rounded-md flex items-center gap-1">
              <Flame className="w-4 h-4 text-white" />
              <span className="text-xs font-bold text-white">RUSH</span>
            </div>
          )}

          <div
            className={`px-3 py-1 rounded-md font-bold ${
              isOverdue
                ? 'bg-red-500 text-white'
                : elapsedMinutes > targetTatMinutes * 0.8
                ? 'bg-orange-500 text-white'
                : 'bg-slate-700 text-slate-300'
            }`}
          >
            <Clock className="w-4 h-4 inline mr-1" />
            {elapsedMinutes}m
          </div>
        </div>
      </div>

      {/* Customer Details (Guest / Delivery orders) */}
      {(order.guestName || order.guestPhone || order.deliveryAddress || order.paymentMethod) && (
        <div className="bg-slate-800/60 rounded-lg px-3 py-2 mb-3 space-y-1 text-sm">
          {order.guestName && (
            <div className="flex items-center gap-2 text-white">
              <span className="text-slate-500">👤</span>
              <span className="font-bold">{order.guestName}</span>
            </div>
          )}
          {order.guestPhone && (
            <div className="flex items-center gap-2 text-slate-300">
              <span className="text-slate-500">📞</span>
              <span className="font-medium">{order.guestPhone}</span>
            </div>
          )}
          {order.deliveryAddress && (
            <div className="flex items-start gap-2 text-slate-300">
              <span className="text-slate-500 mt-0.5">📍</span>
              <span className="leading-tight">{order.deliveryAddress}</span>
            </div>
          )}
          {order.paymentMethod && (
            <div className="flex items-center gap-2">
              <span className="text-slate-500">💳</span>
              <span className={`font-bold ${
                order.paymentStatus === 'paid' ? 'text-green-400' : 'text-amber-400'
              }`}>
                {order.paymentMethod.toUpperCase()}
                {order.paymentStatus === 'paid' ? ' ✓ PAID' : ' (PENDING)'}
              </span>
              {order.totalAmount != null && (
                <span className="text-white font-bold ml-auto">₹{order.totalAmount}</span>
              )}
            </div>
          )}
          {order.notes && (
            <div className="flex items-start gap-2 text-amber-300">
              <span className="text-amber-500">📝</span>
              <span className="italic text-xs">{order.notes}</span>
            </div>
          )}
        </div>
      )}

      {/* Items */}
      <div className="space-y-2 mb-3">
        {order.items.map((item, idx) => {
          const isItemSelected = isSelected && idx === selectedItemIndex;
          let itemBg = 'bg-slate-800';
          let itemText = 'text-white';

          if (item.status === 'ready') {
            itemBg = 'bg-green-600';
            itemText = 'text-white';
          } else if (item.status === 'preparing') {
            itemBg = 'bg-blue-600';
            itemText = 'text-white';
          } else if (item.status === 'served' || item.status === 'bumped') {
            itemBg = 'bg-slate-700';
            itemText = 'text-slate-500';
          }

          return (
            <button
              key={item.id}
              onClick={() => onBumpItem(order.id, item.id)}
              className={`w-full ${itemBg} ${itemText} p-3 rounded-lg text-left transition-all hover:brightness-110 ${
                isItemSelected ? 'ring-2 ring-indigo-400' : ''
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-bold">{item.quantity}x</span>
                    <span className="font-medium">{item.productName}</span>
                  </div>

                  {item.modifiers && item.modifiers.length > 0 && (
                    <div className="text-xs opacity-75 mt-1">
                      {item.modifiers.map((m: any) => m.name).join(', ')}
                    </div>
                  )}

                  {item.notes && (
                    <div className="text-xs opacity-75 mt-1 italic">Note: {item.notes}</div>
                  )}
                </div>

                <div className="text-xs font-bold uppercase px-2 py-1 bg-black/20 rounded">
                  {item.status}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={() => onPrint(order.id)}
          className="flex-shrink-0 p-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
          title="Print KOT"
        >
          <Printer className="w-5 h-5" />
        </button>

        <button
          onClick={() => onBumpOrder(order.id)}
          className={`flex-1 py-2 px-4 rounded-lg font-bold transition-colors ${
            allReady
              ? 'bg-green-600 hover:bg-green-500 text-white'
              : hasPending
              ? 'bg-blue-600 hover:bg-blue-500 text-white'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white'
          }`}
        >
          {allReady ? 'Bump (Serve)' : hasPending ? 'Start All' : 'Mark Ready'}
        </button>
      </div>
    </div>
  );
}
