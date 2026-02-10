'use client';

import { forwardRef } from 'react';
import type { KdsOrder, KdsOrderItem } from '../../lib/kds-types';

interface KotTicketProps {
  order: KdsOrder;
  stationName: string;
}

/**
 * KOT (Kitchen Order Ticket) formatted for 80mm thermal printers.
 * Width: 302px at 96dpi. Monospace font, proper margins.
 * Render inside a hidden div; use window.print() or react-to-print to print.
 */
const KotTicket = forwardRef<HTMLDivElement, KotTicketProps>(function KotTicket(
  { order, stationName },
  ref
) {
  const timestamp = new Date(order.createdAt).toLocaleString([], {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  // Filter items for current station (or all if station is 'all')
  const stationItems =
    stationName === 'all'
      ? order.items
      : order.items.filter(
          (item) => item.station.toLowerCase() === stationName.toLowerCase()
        );

  return (
    <div
      ref={ref}
      className="kot-ticket"
      style={{
        width: '302px',
        padding: '8px 12px',
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '14px',
        lineHeight: '1.4',
        color: '#000',
        backgroundColor: '#fff',
      }}
    >
      {/* Header */}
      <div style={{ textAlign: 'center', borderBottom: '2px dashed #000', paddingBottom: '8px' }}>
        <div style={{ fontSize: '20px', fontWeight: 'bold', letterSpacing: '2px' }}>
          KOT
        </div>
        <div style={{ fontSize: '24px', fontWeight: 'bold', marginTop: '4px' }}>
          #{order.orderNumber}
        </div>
        {order.tableNumber && (
          <div style={{ fontSize: '16px', fontWeight: 'bold', marginTop: '2px' }}>
            Table: {order.tableNumber}
          </div>
        )}
        {order.priority === 'rush' && (
          <div
            style={{
              fontSize: '18px',
              fontWeight: 'bold',
              border: '2px solid #000',
              padding: '2px 8px',
              display: 'inline-block',
              marginTop: '4px',
            }}
          >
            *** RUSH ***
          </div>
        )}
      </div>

      {/* Station */}
      <div
        style={{
          textAlign: 'center',
          padding: '4px 0',
          fontWeight: 'bold',
          fontSize: '16px',
          borderBottom: '1px solid #000',
        }}
      >
        {stationName === 'all' ? 'ALL STATIONS' : stationName.toUpperCase()}
      </div>

      {/* Timestamp */}
      <div style={{ textAlign: 'center', padding: '4px 0', fontSize: '12px' }}>
        {timestamp}
      </div>

      {/* Items */}
      <div style={{ borderTop: '1px dashed #000', paddingTop: '8px' }}>
        {stationItems.map((item) => (
          <KotItemRow key={item.id} item={item} />
        ))}
      </div>

      {/* Footer */}
      <div
        style={{
          borderTop: '2px dashed #000',
          marginTop: '8px',
          paddingTop: '8px',
          textAlign: 'center',
          fontSize: '12px',
        }}
      >
        <div>Items: {stationItems.length}</div>
        <div style={{ marginTop: '4px' }}>--- END ---</div>
      </div>
    </div>
  );
});

function KotItemRow({ item }: { item: KdsOrderItem }) {
  return (
    <div style={{ marginBottom: '8px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span style={{ fontWeight: 'bold', fontSize: '16px' }}>
          {item.quantity}x {item.productName}
        </span>
      </div>
      {item.modifiers && item.modifiers.length > 0 && (
        <div style={{ paddingLeft: '16px', fontSize: '12px' }}>
          {item.modifiers.map((mod, i) => (
            <div key={i}>+ {mod}</div>
          ))}
        </div>
      )}
      {item.notes && (
        <div
          style={{
            paddingLeft: '16px',
            fontSize: '12px',
            fontWeight: 'bold',
            fontStyle: 'italic',
          }}
        >
          NOTE: {item.notes}
        </div>
      )}
    </div>
  );
}

export default KotTicket;

// Print-specific CSS (inject via style tag or import in layout)
export const KOT_PRINT_STYLES = `
@media print {
  body * {
    visibility: hidden;
  }
  .kot-print-container,
  .kot-print-container * {
    visibility: visible;
  }
  .kot-print-container {
    position: absolute;
    left: 0;
    top: 0;
    width: 302px;
  }
  @page {
    size: 80mm auto;
    margin: 0;
  }
}
`;
