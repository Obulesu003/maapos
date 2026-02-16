'use client';

import { useState } from 'react';
import { printReceipt, ReceiptData } from '../lib/print-service';

interface ReceiptPreviewProps {
  data: ReceiptData;
  onClose: () => void;
}

export default function ReceiptPreview({ data, onClose }: ReceiptPreviewProps) {
  const [isPrinting, setIsPrinting] = useState(false);

  function handlePrint() {
    setIsPrinting(true);
    printReceipt(data);
    setTimeout(() => {
      setIsPrinting(false);
      onClose();
    }, 2000);
  }

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[70] p-4">
      <div className="bg-slate-900 rounded-2xl w-full max-w-lg border border-slate-800 flex flex-col max-h-[90vh]">
        <div className="p-4 border-b border-slate-800 flex justify-between items-center">
          <h2 className="text-lg font-bold text-white">Receipt Preview</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
        </div>

        <div className="flex-1 overflow-auto p-8 bg-slate-800 flex justify-center">
          <div style={{ fontFamily: "'Courier New', monospace", padding: 20, background: 'white', color: 'black', maxWidth: 320, margin: '0 auto', boxShadow: '0 0 10px rgba(0,0,0,0.1)' }}>
            <div style={{ textAlign: 'center', marginBottom: 20, borderBottom: '1px dashed #000', paddingBottom: 10 }}>
              <h2 style={{ margin: 0 }}>{data.restaurantName}</h2>
              <p style={{ margin: '2px 0', fontSize: 12 }}>{data.address}</p>
              <p style={{ margin: '2px 0', fontSize: 12 }}>GSTIN: {data.gstIn}</p>
            </div>

            <div style={{ marginBottom: 20, fontSize: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Date:</span> <span>{new Date(data.date).toLocaleDateString()}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Order #:</span> <span>{data.orderNumber}</span></div>
              {data.table && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Table:</span> <span>{data.table}</span></div>
              )}
            </div>

            <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse', marginBottom: 20 }}>
              <thead>
                <tr style={{ borderBottom: '1px dashed #000' }}>
                  <th style={{ textAlign: 'left', padding: '4px 0' }}>Item</th>
                  <th style={{ textAlign: 'right', width: 40 }}>Qty</th>
                  <th style={{ textAlign: 'right', width: 60 }}>Amt</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item, idx) => (
                  <tr key={idx}>
                    <td style={{ padding: '4px 0' }}>{item.name}</td>
                    <td style={{ textAlign: 'right' }}>{item.quantity}</td>
                    <td style={{ textAlign: 'right' }}>{item.total.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ borderTop: '1px dashed #000', paddingTop: 10, fontSize: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span>Subtotal</span> <span>{data.subtotal.toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span>Tax (5%)</span> <span>{data.tax.toFixed(2)}</span>
              </div>
              {data.discount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, color: 'green' }}>
                  <span>Discount</span> <span>-{data.discount.toFixed(2)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontWeight: 'bold', fontSize: 14 }}>
                <span>Total</span> <span>₹{data.total.toFixed(2)}</span>
              </div>
            </div>

            <div style={{ textAlign: 'center', marginTop: 30, fontSize: 12 }}>
              <p>*** Thank You ***</p>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-slate-800 flex gap-4">
          <button
            onClick={onClose}
            className="flex-1 py-3 bg-slate-800 rounded-lg text-white font-medium hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            onClick={handlePrint}
            disabled={isPrinting}
            className="flex-1 py-3 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500 flex items-center justify-center gap-2"
          >
            {isPrinting ? 'Printing...' : 'Print Receipt'}
          </button>
        </div>
      </div>
    </div>
  );
}
