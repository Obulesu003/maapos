'use client';

export default function KdsPrintSlip({ order }: { order: any }) {
  if (!order) return null;

  const createdAt = order.createdAt ? new Date(order.createdAt) : new Date();
  const totalItems = order.items?.reduce((sum: number, i: any) => sum + (i.quantity || 1), 0) || 0;

  return (
    <>
      {/* Print-only styles: hide everything else, show only this slip */}
      <style jsx global>{`
        @media print {
          /* Hide everything on page */
          body > *:not(#kds-print-area),
          nav, header, footer, aside,
          .no-print {
            display: none !important;
            visibility: hidden !important;
          }

          /* Reset page for thermal printer */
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

          /* Show print area */
          #kds-print-area {
            display: block !important;
            visibility: visible !important;
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            width: 80mm !important;
            background: white !important;
            z-index: 99999 !important;
          }
        }

        /* Hide on screen */
        @media screen {
          #kds-print-area {
            display: none !important;
          }
        }
      `}</style>

      <div id="kds-print-area">
        <div style={{ width: '80mm', padding: '4mm', fontFamily: "'Courier New', monospace", fontSize: '12px', color: '#000', background: '#fff' }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '8px' }}>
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
                    <div style={{ fontSize: '9px', border: '1px solid #000', padding: '0 3px', marginLeft: '4px', whiteSpace: 'nowrap' }}>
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
    </>
  );
}
