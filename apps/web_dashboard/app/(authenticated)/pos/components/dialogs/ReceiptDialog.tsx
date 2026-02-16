'use client';

import { Order, OrderItem, Modifier } from '../../../../lib/api';
import { useRef } from 'react';
import { useReactToPrint } from 'react-to-print';

interface ReceiptDialogProps {
    order: Order | any; // Use proper type if available or loose type for now to match pos/page
    onClose: () => void;
}

export default function ReceiptDialog({ order, onClose }: ReceiptDialogProps) {
    const componentRef = useRef<HTMLDivElement>(null);

    const handlePrint = () => {
        const content = componentRef.current;
        if (content) {
            const printWindow = window.open('', '_blank');
            printWindow?.document.write(`
        <html>
          <head>
            <title>Print Receipt</title>
            <style>
              body { font-family: 'Courier New', monospace; padding: 20px; text-align: center; }
              table { width: 100%; text-align: left; border-collapse: collapse; margin: 10px 0; }
              th, td { padding: 5px 0; border-bottom: 1px dashed #000; font-size: 14px; }
              .header { margin-bottom: 20px; }
              .title { font-size: 20px; font-weight: bold; }
              .totals { margin-top: 10px; border-top: 1px dashed #000; padding-top: 10px; text-align: right; }
              .footer { margin-top: 30px; font-size: 12px; }
              @media print {
                @page { margin: 0; size: 80mm auto; }
                body { margin: 0.5cm; }
              }
            </style>
          </head>
          <body>
            ${content.innerHTML}
          </body>
        </html>
      `);
            printWindow?.document.close();
            printWindow?.focus();
            printWindow?.print();
            printWindow?.close();
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4">
            <div className="bg-white rounded-lg shadow-2xl max-w-lg w-full overflow-hidden text-slate-900 flex flex-col max-h-[90vh]">

                {/* Receipt Preview (Scrollable) */}
                <div className="flex-1 overflow-auto p-4 md:p-8 bg-white" ref={componentRef}>
                    <div className="text-center mb-6">
                        <h1 className="text-2xl font-bold uppercase tracking-wider">MAA POS</h1>
                        <p className="text-sm text-gray-500">Urban Feast Dashboard</p>
                        <p className="text-sm text-gray-500">Date: {new Date().toLocaleString()}</p>
                        <p className="text-sm text-gray-500 font-bold mt-2">Order #{order.orderNumber}</p>
                    </div>

                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b-2 border-dashed border-gray-300">
                                <th className="pb-2 text-left">Item</th>
                                <th className="pb-2 text-center">Qty</th>
                                <th className="pb-2 text-right">Price</th>
                            </tr>
                        </thead>
                        <tbody>
                            {order.items.map((item: any, i: number) => (
                                <tr key={i} className="border-b border-dashed border-gray-200">
                                    <td className="py-2">
                                        <div className="font-bold">{item.productName}</div>
                                        {item.modifiers && item.modifiers.length > 0 && (
                                            <div className="text-xs text-slate-500">
                                                {item.modifiers.map((m: any) => m.name).join(', ')}
                                            </div>
                                        )}
                                    </td>
                                    <td className="py-2 text-center">{item.quantity}</td>
                                    <td className="py-2 text-right">₹{(item.unitPrice * item.quantity).toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <div className="mt-4 space-y-1 text-sm border-t-2 border-dashed border-gray-300 pt-4">
                        <div className="flex justify-between">
                            <span>Subtotal</span>
                            <span>₹{(order.total - (order.tax || 0) + (order.discount || 0)).toFixed(2)}</span>
                        </div>
                        {order.tax > 0 && (
                            <div className="flex justify-between text-gray-500">
                                <span>Tax (5%)</span>
                                <span>₹{order.tax.toFixed(2)}</span>
                            </div>
                        )}
                        {order.discount > 0 && (
                            <div className="flex justify-between text-green-600">
                                <span>Discount</span>
                                <span>-₹{order.discount.toFixed(2)}</span>
                            </div>
                        )}
                        <div className="flex justify-between font-bold text-lg border-t-2 border-black pt-2 mt-2">
                            <span>TOTAL</span>
                            <span>₹{order.total.toFixed(2)}</span>
                        </div>
                    </div>

                    {/* Payment Method */}
                    {order.paymentMethod && (
                        <div className="mt-4 text-center text-sm">
                            <p className="text-gray-500">
                                Payment: <span className="font-bold">
                                    {order.paymentMethod === 'borrow' ? 'CREDIT / UDHAR' : order.paymentMethod.toUpperCase()}
                                </span>
                            </p>
                        </div>
                    )}

                    {/* Credit/Borrow Note */}
                    {order.paymentMethod === 'borrow' && (
                        <div className="mt-2 border border-dashed border-gray-400 rounded p-2 text-center">
                            <p className="text-sm font-semibold text-gray-700">This order is on credit.</p>
                            {order.outstandingBalance !== undefined && (
                                <p className="text-xs text-gray-500">Outstanding balance: ₹{Number(order.outstandingBalance).toFixed(2)}</p>
                            )}
                        </div>
                    )}

                    <div className="mt-8 text-center text-xs text-gray-400">
                        <p>Thank you for dining with us!</p>
                        <p className="mt-1">Powered by MAA POS</p>
                    </div>
                </div>

                {/* Actions */}
                <div className="p-4 bg-slate-50 border-t flex gap-3">
                    <button
                        onClick={onClose}
                        className="flex-1 py-3 px-4 rounded-lg border border-slate-300 text-slate-700 font-medium hover:bg-slate-100"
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
