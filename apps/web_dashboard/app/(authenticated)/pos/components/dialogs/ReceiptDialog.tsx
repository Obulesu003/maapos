'use client';

import { Order, OrderItem, Modifier, getOutletSettings, OutletSettings } from '../../../../lib/api';
import { useRef, useEffect, useState } from 'react';
import { useReactToPrint } from 'react-to-print';

interface ReceiptDialogProps {
    order: Order | any; // Use proper type if available or loose type for now to match pos/page
    onClose: () => void;
}

export default function ReceiptDialog({ order, onClose }: ReceiptDialogProps) {
    const componentRef = useRef<HTMLDivElement>(null);
    const [settings, setSettings] = useState<OutletSettings | null>(null);

    useEffect(() => {
        const fetchSettings = async () => {
            const userStr = localStorage.getItem('maa_user');
            if (userStr) {
                const user = JSON.parse(userStr);
                const data = await getOutletSettings(user.outletId);
                if (data) setSettings(data);
            }
        };
        fetchSettings();
    }, []);

    const handlePrint = () => {
        const content = componentRef.current;
        if (content) {
            const printWindow = window.open('', '_blank');
            printWindow?.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Print Receipt</title>
            <link href="https://fonts.googleapis.com/css2?family=Roboto+Mono:wght@400;500;700&display=swap" rel="stylesheet">
            <style>
              body { 
                font-family: 'Roboto Mono', monospace; 
                padding: 0; 
                margin: 0;
                width: 76mm; /* slightly less than 80mm to prevent overflow */
                font-size: 12px;
                color: #000;
                line-height: 1.2;
              }
              .receipt-container {
                padding: 2mm 0;
                width: 100%;
              }
              
              /* Utilities */
              .text-center { text-align: center; }
              .text-right { text-align: right; }
              .text-left { text-align: left; }
              .font-bold { font-weight: 700; }
              .uppercase { text-transform: uppercase; }
              .dashed-line { border-top: 1px dashed #000; margin: 6px 0; width: 100%; }
              .flex { display: flex; justify-content: space-between; }
              
              /* Header */
              .logo { max-width: 60px; max-height: 60px; object-fit: contain; margin-bottom: 5px; display: block; margin-left: auto; margin-right: auto; }
              .business-name { font-size: 16px; font-weight: 700; margin-bottom: 2px; }
              .address { font-size: 10px; margin-bottom: 4px; white-space: pre-wrap; }
              .tax-invoice { border: 1px solid #000; border-radius: 4px; padding: 2px 8px; font-weight: 700; font-size: 14px; margin: 8px auto; display: inline-block; }
              
              /* Info Grid */
              .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; font-size: 10px; margin-bottom: 8px; }
              
              /* Table */
              table { width: 100%; border-collapse: collapse; margin-top: 5px; }
              th { text-align: left; border-bottom: 1px dashed #000; padding-bottom: 4px; font-size: 10px; text-transform: uppercase; }
              td { padding: 4px 0; vertical-align: top; font-size: 11px; }
              
              /* Column Widths - Fixed for alignment */
              .col-item { width: 45%; }
              .col-qty { width: 15%; text-align: center; }
              .col-price { width: 20%; text-align: right; }
              .col-amt { width: 20%; text-align: right; }
              
              /* Totals */
              .totals-box { margin-top: 5px; margin-left: 30%; } /* Align right side */
              .total-row { display: flex; justify-content: space-between; margin-bottom: 2px; }
              .grand-total { border-top: 1px dashed #000; border-bottom: 1px dashed #000; padding: 6px 0; margin-top: 6px; font-size: 16px; font-weight: 700; }
              
              /* Footer */
              .footer { margin-top: 15px; font-size: 10px; text-align: center; }
              
              @media print {
                @page { margin: 0; size: 80mm auto; }
                body { margin: 0; }
              }
            </style>
          </head>
          <body>
            <div class="receipt-container">
                ${content.innerHTML}
            </div>
            <script>
                window.onload = function() {
                    window.print();
                    setTimeout(function() { window.close(); }, 500);
                }
            </script>
          </body>
        </html>
      `);
            printWindow?.document.close();
            // Focus not needed for some browsers if window.print() is called directly, but good for safety
            printWindow?.focus();
        }
    };

    // Fallback if settings not loaded yet
    const businessName = settings?.businessName || settings?.name || 'My Restaurant';
    const address = settings?.address || '';
    const gst = settings?.gstNumber;
    const cin = settings?.cin;
    const logoUrl = settings?.logoUrl;

    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4 font-mono">
            <div 
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-lg shadow-2xl max-w-md w-full overflow-hidden text-black flex flex-col max-h-[90vh]"
            >
                {/* On-Screen Preview uses Google Font for consistency */}
                <style jsx global>{`
                    @import url('https://fonts.googleapis.com/css2?family=Roboto+Mono:wght@400;500;700&display=swap');
                    .receipt-preview { font-family: 'Roboto Mono', monospace; }
                `}</style>

                {/* Receipt Preview (Scrollable) */}
                <div className="flex-1 overflow-auto p-6 bg-white receipt-preview text-xs leading-tight" ref={componentRef}>
                    
                    {/* Header */}
                    <div className="text-center">
                        {logoUrl && <img src={logoUrl} alt="Logo" className="mx-auto max-h-[60px] object-contain mb-2" />}
                        <h1 className="text-base font-bold uppercase mb-1">{businessName}</h1>
                        {settings?.tagline && <p className="italic text-[10px] mb-1">{settings.tagline}</p>}
                        {address && <div className="text-[10px] whitespace-pre-wrap px-4 mb-1">{address}</div>}
                        
                        <div className="text-[10px] space-y-0.5">
                            {gst && <p>GSTIN: {gst}</p>}
                            {cin && <p>CIN: {cin}</p>}
                        </div>

                        <div className="border border-black px-2 py-0.5 inline-block my-2 font-bold text-sm rounded">
                            TAX INVOICE
                        </div>
                    </div>

                    {/* Order Info Grid */}
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[10px] border-b border-dashed border-black pb-2 mb-2">
                        <div className="text-left">
                            <p>Date: {new Date().toLocaleDateString()}</p>
                            <p>Time: {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
                        </div>
                        <div className="text-right">
                            <p className="font-bold">Ord #: {order.orderNumber}</p>
                            <p>Type: {order.orderType?.toUpperCase() || 'DINE-IN'}</p>
                        </div>
                        {order.tableId && <div className="col-span-2 text-center font-bold mt-1">Table: {order.tableId}</div>}
                    </div>

                    {/* Items Table */}
                    <table className="w-full text-xs mb-2">
                        <thead>
                            <tr className="border-b border-dashed border-black">
                                <th className="pb-1 text-left w-[45%]">ITEM</th>
                                <th className="pb-1 text-center w-[15%]">QTY</th>
                                <th className="pb-1 text-right w-[20%]">RATE</th>
                                <th className="pb-1 text-right w-[20%]">AMT</th>
                            </tr>
                        </thead>
                        <tbody>
                            {order.items.map((item: any, i: number) => (
                                <tr key={i}>
                                    <td className="py-1 pr-1 align-top">
                                        <div className="font-bold">{item.productName}</div>
                                        {item.modifiers && item.modifiers.length > 0 && (
                                            <div className="text-[9px] text-gray-600 pl-2">
                                                {item.modifiers.map((m: any) => m.name).join(', ')}
                                            </div>
                                        )}
                                        {item.notes && (
                                            <div className="text-[9px] italic text-gray-500 pl-2">
                                                "{item.notes}"
                                            </div>
                                        )}
                                    </td>
                                    <td className="py-1 text-center align-top">{item.quantity}</td>
                                    <td className="py-1 text-right align-top">{item.unitPrice.toFixed(2)}</td>
                                    <td className="py-1 text-right align-top">{(item.unitPrice * item.quantity).toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <div className="border-t border-dashed border-black mb-2"></div>

                    {/* Totals */}
                    <div className="flex flex-col items-end text-xs space-y-1">
                        <div className="flex justify-between w-full max-w-[60%]">
                            <span>Subtotal:</span>
                            <span>{((order.subtotal || 0)).toFixed(2)}</span>
                        </div>
                        
                        {(order.discount || 0) > 0 && (
                            <div className="flex justify-between w-full max-w-[60%]">
                                <span>Discount:</span>
                                <span>-{(order.discount || 0).toFixed(2)}</span>
                            </div>
                        )}

                        {(order.tax || 0) > 0 && (
                            <div className="flex justify-between w-full max-w-[60%]">
                                <span>Tax ({settings?.taxRate || 5}%):</span>
                                <span>{(order.tax || 0).toFixed(2)}</span>
                            </div>
                        )}
                        
                        {/* Grand Total */}
                        <div className="flex justify-between w-full max-w-[100%] border-t border-b border-dashed border-black py-2 mt-2 font-bold text-base">
                            <span>TOTAL</span>
                            <span>{order.total.toFixed(2)}</span>
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="mt-6 text-center text-[10px]">
                        <p>*** Thank You For Visiting ***</p>
                        <p className="mt-1 text-gray-400 text-[8px]">Powered by MAA POS</p>
                    </div>
                </div>

                {/* Actions */}
                <div className="p-4 bg-slate-50 border-t flex gap-3">
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onClose();
                        }}
                        className="flex-1 py-3 px-4 rounded-lg border border-slate-300 text-slate-700 font-medium hover:bg-slate-100 cursor-pointer"
                    >
                        Close
                    </button>
                    <button
                        onClick={handlePrint}
                        className="flex-1 py-3 px-4 rounded-lg bg-indigo-600 text-white font-bold hover:bg-indigo-500 shadow-lg"
                    >
                        🖨️ Print Receipt
                    </button>
                </div>

            </div>
        </div>
    );
}
