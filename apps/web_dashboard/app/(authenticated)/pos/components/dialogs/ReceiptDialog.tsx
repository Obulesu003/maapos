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
        <html>
          <head>
            <title>Print Receipt</title>
            <style>
              body { 
                font-family: 'Courier New', monospace; 
                padding: 0; 
                margin: 0;
                width: 80mm;
              }
              .receipt-container {
                padding: 10px;
                width: 100%;
                box-sizing: border-box;
              }
              table { width: 100%; text-align: left; border-collapse: collapse; margin: 5px 0; }
              th, td { padding: 4px 0; font-size: 12px; vertical-align: top; }
              th { border-bottom: 1px dashed #000; text-transform: uppercase; }
              td { border-bottom: none; }
              
              .header { text-align: center; margin-bottom: 10px; }
              .logo { max-width: 100px; max-height: 80px; object-fit: contain; margin-bottom: 5px; }
              .title { font-size: 16px; font-weight: bold; text-transform: uppercase; margin: 5px 0; }
              .info { font-size: 12px; margin: 2px 0; }
              
              .divider { border-top: 1px dashed #000; margin: 5px 0; }
              
              .totals { margin-top: 5px; text-align: right; font-size: 12px; }
              .total-row { display: flex; justify-content: space-between; margin: 2px 0; }
              .grand-total { font-weight: bold; font-size: 16px; margin-top: 5px; border-top: 1px dashed #000; padding-top: 5px; }
              
              .footer { margin-top: 20px; text-align: center; font-size: 10px; }
              
              @media print {
                @page { margin: 0; size: 80mm auto; }
                body { margin: 0; }
                .no-print { display: none; }
              }
            </style>
          </head>
          <body>
            <div class="receipt-container">
                ${content.innerHTML}
            </div>
            <script>
                // Auto print and close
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
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4">
            <div 
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-lg shadow-2xl max-w-md w-full overflow-hidden text-black flex flex-col max-h-[90vh]"
            >

                {/* Receipt Preview (Scrollable) */}
                <div className="flex-1 overflow-auto p-4 bg-white font-mono text-sm leading-tight" ref={componentRef}>
                    <div className="text-center mb-4">
                        {logoUrl && (
                            <img src={logoUrl} alt="Logo" className="mx-auto max-h-20 mb-2 object-contain" />
                        )}
                        <h1 className="text-xl font-bold uppercase">{businessName}</h1>
                        {settings?.tagline && <p className="italic text-xs mt-1">{settings.tagline}</p>}
                        
                        {address && (
                            <div className="text-xs mt-2 whitespace-pre-wrap px-4">{address}</div>
                        )}
                        
                        <div className="text-xs mt-2">
                            {gst && <p>GSTIN: {gst}</p>}
                            {cin && <p>CIN: {cin}</p>}
                        </div>
                        
                        <div className="border-t border-dashed border-black my-2"></div>
                        
                        <div className="flex justify-between text-xs">
                            <span>Date: {new Date().toLocaleDateString()}</span>
                            <span>Time: {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                        </div>
                        <div className="flex justify-between text-xs font-bold mt-1">
                            <span>Order #{order.orderNumber}</span>
                            <span>{order.orderType?.toUpperCase() || 'DINE-IN'}</span>
                        </div>
                    </div>

                    <div className="border-t border-dashed border-black my-2"></div>

                    <table className="w-full text-xs">
                        <thead>
                            <tr className="border-b border-dashed border-black">
                                <th className="pb-1 text-left w-6/12">ITEM</th>
                                <th className="pb-1 text-center w-2/12">QTY</th>
                                <th className="pb-1 text-right w-4/12">AMT</th>
                            </tr>
                        </thead>
                        <tbody>
                            {order.items.map((item: any, i: number) => (
                                <tr key={i}>
                                    <td className="py-1 pr-1">
                                        <div className="font-bold">{item.productName}</div>
                                        {item.modifiers && item.modifiers.length > 0 && (
                                            <div className="text-[10px] text-gray-600 pl-2">
                                                {item.modifiers.map((m: any) => m.name).join(', ')}
                                            </div>
                                        )}
                                        {item.notes && (
                                            <div className="text-[10px] italic text-gray-500 pl-2">
                                                "{item.notes}"
                                            </div>
                                        )}
                                    </td>
                                    <td className="py-1 text-center align-top">{item.quantity}</td>
                                    <td className="py-1 text-right align-top">{(item.unitPrice * item.quantity).toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <div className="border-t border-dashed border-black my-2"></div>

                    <div className="space-y-1 text-xs">
                        <div className="flex justify-between">
                            <span>Subtotal</span>
                            <span>{(order.total - (order.tax || 0) + (order.discount || 0)).toFixed(2)}</span>
                        </div>
                        {order.tax > 0 && (
                            <div className="flex justify-between">
                                <span>Tax ({settings?.taxRate || 5}%)</span>
                                <span>{order.tax.toFixed(2)}</span>
                            </div>
                        )}
                        {order.discount > 0 && (
                            <div className="flex justify-between">
                                <span>Discount</span>
                                <span>-{order.discount.toFixed(2)}</span>
                            </div>
                        )}
                        
                        <div className="border-t border-dashed border-black my-1"></div>
                        
                        <div className="flex justify-between font-bold text-lg">
                            <span>TOTAL</span>
                            <span>{order.total.toFixed(2)}</span>
                        </div>
                    </div>

                    <div className="mt-6 text-center text-[10px]">
                        <p>*** Thank You ***</p>
                        <p className="mt-1">Powered by MAA POS</p>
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
