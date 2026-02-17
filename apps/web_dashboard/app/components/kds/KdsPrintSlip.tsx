'use client';

import { useEffect, useCallback } from 'react';
import {
  getPrinterService,
  isNativePlatform,
  encodeKOT,
  usePrinterStore,
} from '@/app/lib/printer';
import type { KOTData } from '@/app/lib/printer';

const PRINT_STYLES = `
@media print {
  body * { visibility: hidden !important; }
  #kds-print-area, #kds-print-area * { visibility: visible !important; }
  #kds-print-area {
    position: absolute;
    left: 0;
    top: 0;
    width: 80mm;
    background: white !important;
    z-index: 99999;
  }
  @page {
    size: 80mm auto;
    margin: 2mm;
  }
  body {
    background: white !important;
    color: black !important;
    font-family: 'Courier New', monospace !important;
    font-size: 12px !important;
    margin: 0 !important;
    padding: 0 !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
}
`;

export default function KdsPrintSlip({ order, restaurantName }: { order: any; restaurantName?: string }) {
  const kotPrinter = usePrinterStore((s) => s.kotPrinter);

  // Inject print styles into <head> on mount, remove on unmount
  useEffect(() => {
    const style = document.createElement('style');
    style.setAttribute('data-kds-print', 'true');
    style.textContent = PRINT_STYLES;
    document.head.appendChild(style);
    return () => {
      document.head.removeChild(style);
    };
  }, []);

  // Native (Capacitor) printing — auto-print when order is set
  useEffect(() => {
    if (!order || !isNativePlatform()) return;
    if (!kotPrinter) {
      console.warn('KdsPrintSlip: No KOT printer configured. Skipping native print.');
      return;
    }

    const printNative = async () => {
      try {
        const kotData: KOTData = {
          restaurantName: restaurantName || undefined,
          orderNumber: order.orderNumber,
          tableNumber: order.tableNumber || order.table,
          createdAt: order.createdAt,
          priority: order.priority,
          items: (order.items || []).map((item: any) => ({
            productName: item.productName,
            quantity: item.quantity || 1,
            modifiers: item.modifiers,
            notes: item.notes,
            station: item.station,
          })),
        };

        const escposBytes = encodeKOT(kotData);
        const svc = getPrinterService(kotPrinter.type);
        if (!svc.isConnected()) {
          await svc.connect(kotPrinter);
        }
        await svc.print(escposBytes);
      } catch (err) {
        console.error('KDS native print failed:', err);
      }
    };

    printNative();
  }, [order, kotPrinter, restaurantName]);

  if (!order) return null;

  const createdAt = order.createdAt ? new Date(order.createdAt) : new Date();
  const totalItems = order.items?.reduce((sum: number, i: any) => sum + (i.quantity || 1), 0) || 0;

  return (
    <div id="kds-print-area" style={{ display: 'none' }}>
      <div style={{ width: '80mm', padding: '4mm', fontFamily: "'Courier New', monospace", fontSize: '12px', color: '#000', background: '#fff' }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '8px' }}>
          {restaurantName && <div style={{ fontSize: '14px', fontWeight: 'bold' }}>{restaurantName}</div>}
          <div style={{ fontSize: '20px', fontWeight: 'bold', letterSpacing: '2px' }}>KOT</div>
          <div style={{ fontSize: '10px', marginTop: '2px' }}>Kitchen Order Ticket</div>
        </div>

        {/* Dashed separator */}
        <div style={{ borderTop: '2px dashed #000', margin: '6px 0' }} />

        {/* Order Info */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
          <div style={{ fontSize: '18px', fontWeight: 'bold' }}>#{order.orderNumber}</div>
          {order.priority === 'high' && (
            <div style={{ fontSize: '14px', fontWeight: 'bold', border: '2px solid #000', padding: '0 6px' }}>
              RUSH
            </div>
          )}
        </div>

        {order.tableNumber && (
          <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '2px' }}>
            Table: {order.tableNumber}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', marginBottom: '4px' }}>
          <span>{createdAt.toLocaleDateString()}</span>
          <span>{createdAt.toLocaleTimeString()}</span>
        </div>

        <div style={{ fontSize: '10px', marginBottom: '4px' }}>
          Items: {totalItems}
        </div>

        {/* Dashed separator */}
        <div style={{ borderTop: '2px dashed #000', margin: '6px 0' }} />

        {/* Items */}
        <div>
          {order.items?.map((item: any, idx: number) => (
            <div key={idx} style={{ marginBottom: '8px', paddingBottom: '4px', borderBottom: idx < order.items.length - 1 ? '1px dotted #999' : 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <span style={{ fontSize: '16px', fontWeight: 'bold' }}>{item.quantity}x </span>
                  <span style={{ fontSize: '14px', fontWeight: 'bold' }}>{item.productName}</span>
                </div>
                {item.station && (
                  <div style={{ fontSize: '9px', border: '1px solid #000', padding: '0 3px', marginLeft: '4px', whiteSpace: 'nowrap' as const }}>
                    {item.station.toUpperCase()}
                  </div>
                )}
              </div>

              {item.modifiers?.length > 0 && (
                <div style={{ fontSize: '11px', paddingLeft: '12px', marginTop: '2px' }}>
                  + {item.modifiers.map((m: any) => typeof m === 'string' ? m : m.name).join(', ')}
                </div>
              )}

              {item.notes && (
                <div style={{ fontSize: '11px', paddingLeft: '12px', marginTop: '2px', fontStyle: 'italic' }}>
                  ** {item.notes}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Dashed separator */}
        <div style={{ borderTop: '2px dashed #000', margin: '6px 0' }} />

        {/* Footer */}
        <div style={{ textAlign: 'center', fontSize: '10px' }}>
          {order.priority && order.priority !== 'normal' && (
            <div style={{ fontWeight: 'bold', fontSize: '12px', marginBottom: '4px' }}>
              Priority: {order.priority.toUpperCase()}
            </div>
          )}
          <div>Printed: {new Date().toLocaleTimeString()}</div>
        </div>
      </div>
    </div>
  );
}
