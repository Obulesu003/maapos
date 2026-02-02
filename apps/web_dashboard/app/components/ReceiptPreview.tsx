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

  // Generate preview safe HTML (remove html/body tags for embedded view)
  const previewHtml = `
    <div style="font-family: 'Courier New', monospace; padding: 20px; background: white; color: black; max-width: 320px; margin: 0 auto; box-shadow: 0 0 10px rgba(0,0,0,0.1);">
      ${document.createElement('div').innerHTML = `
        <div style="text-align: center; margin-bottom: 20px; border-bottom: 1px dashed #000; padding-bottom: 10px;">
          <h2 style="margin:0">${data.restaurantName}</h2>
          <p style="margin:2px 0; font-size:12px">${data.address}</p>
          <p style="margin:2px 0; font-size:12px">GSTIN: ${data.gstIn}</p>
        </div>
        
        <div style="margin-bottom: 20px; font-size: 12px;">
          <div style="display:flex; justify-content:space-between"><span>Date:</span> <span>${new Date(data.date).toLocaleDateString()}</span></div>
          <div style="display:flex; justify-content:space-between"><span>Order #:</span> <span>${data.orderNumber}</span></div>
          ${data.table ? `<div style="display:flex; justify-content:space-between"><span>Table:</span> <span>${data.table}</span></div>` : ''}
        </div>

        <table style="width:100%; font-size:12px; border-collapse:collapse; margin-bottom:20px">
          <tr style="border-bottom:1px dashed #000">
            <th style="text-align:left; padding:4px 0">Item</th>
            <th style="text-align:right; width:40px">Qty</th>
            <th style="text-align:right; width:60px">Amt</th>
          </tr>
          ${data.items.map(item => `
            <tr>
              <td style="padding:4px 0">${item.name}</td>
              <td style="text-align:right">${item.quantity}</td>
              <td style="text-align:right">${item.total.toFixed(2)}</td>
            </tr>
          `).join('')}
        </table>

        <div style="border-top:1px dashed #000; padding-top:10px; font-size:12px">
          <div style="display:flex; justify-content:space-between; margin-bottom:4px">
            <span>Subtotal</span> <span>${data.subtotal.toFixed(2)}</span>
          </div>
          <div style="display:flex; justify-content:space-between; margin-bottom:4px">
            <span>Tax (5%)</span> <span>${data.tax.toFixed(2)}</span>
          </div>
          ${data.discount > 0 ? `
            <div style="display:flex; justify-content:space-between; margin-bottom:4px; color:green">
              <span>Discount</span> <span>-${data.discount.toFixed(2)}</span>
            </div>
          ` : ''}
          <div style="display:flex; justify-content:space-between; margin-top:10px; font-weight:bold; font-size:14px">
            <span>Total</span> <span>₹${data.total.toFixed(2)}</span>
          </div>
        </div>
        
        <div style="text-align:center; margin-top:30px; font-size:12px">
          <p>*** Thank You ***</p>
        </div>
      `}
    </div>
  `;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[70] p-4">
      <div className="bg-slate-900 rounded-2xl w-full max-w-lg border border-slate-800 flex flex-col max-h-[90vh]">
        <div className="p-4 border-b border-slate-800 flex justify-between items-center">
          <h2 className="text-lg font-bold text-white">Receipt Preview</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
        </div>

        <div className="flex-1 overflow-auto p-8 bg-slate-800 flex justify-center">
          <div dangerouslySetInnerHTML={{ __html: previewHtml }} />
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
            {isPrinting ? 'Printing...' : '🖨️ Print Receipt'}
          </button>
        </div>
      </div>
    </div>
  );
}
