'use client';

import { Order, OrderItem, Modifier, getOutletSettings, OutletSettings } from '../../../../lib/api';
import { useRef, useEffect, useState } from 'react'; // React imports
import { useReactToPrint } from 'react-to-print';
import QRCode from 'react-qr-code';
import { formatOrderNumber, calculateInclusiveTax } from '../../../../lib/utils';

interface ReceiptDialogProps {
    order: Order | any;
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
                width: 78mm; /* Standard 80mm thermal paper width */
                font-size: 12px; /* Slightly larger for clarity */
                color: #000;
                line-height: 1.3;
              }
              .receipt-container {
                padding: 2mm 0;
                width: 100%;
                text-align: center;
              }
              
              /* Utilities */
              .text-center { text-align: center; }
              .text-right { text-align: right; }
              .text-left { text-align: left; }
              .font-bold { font-weight: 700; }
              .uppercase { text-transform: uppercase; }
              .block { display: block; }
              
              /* Borders - Solid Lines */
              .border-bottom { border-bottom: 1px solid #000; }
              .border-top { border-top: 1px solid #000; }
              .border-y { border-top: 1px solid #000; border-bottom: 1px solid #000; }
              
              /* Header */
              .logo { max-width: 60px; max-height: 60px; margin: 0 auto 5px; object-fit: contain; filter: grayscale(100%); }
              .title { font-size: 16px; font-weight: bold; margin-bottom: 2px; }
              .subtitle { font-size: 12px; margin-bottom: 4px; white-space: pre-wrap; line-height: 1.2; }
              
              /* Info Grid - Fixed Columns */
              .info-grid { display: grid; grid-template-columns: 1fr auto; gap: 8px; font-size: 12px; margin-bottom: 4px; text-align: left; }
              .info-right { text-align: right; }
              
              /* Tables */
              table { width: 100%; border-collapse: collapse; margin-top: 8px; margin-bottom: 8px; }
              th { text-align: left; border-top: 1px solid #000; border-bottom: 1px solid #000; padding: 4px 0; font-size: 12px; text-transform: uppercase; font-weight: bold; }
              td { padding: 4px 0; vertical-align: top; font-size: 12px; }
              
              /* Financials */
              .financials { width: 100%; text-align: right; font-size: 12px; margin-top: 4px; }
              .fin-row { display: flex; justify-content: space-between; margin-bottom: 2px; }
              .total-row { display: flex; justify-content: space-between; font-weight: bold; font-size: 16px; margin-top: 8px; border-top: 1px solid #000; border-bottom: 1px solid #000; padding: 6px 0; }
              
              /* Footer */
              .footer { margin-top: 12px; border-top: 1px solid #000; padding-top: 8px; }

              @media print {
                @page { margin: 0; size: 80mm auto; }
                body { margin: 0; padding: 2mm; }
              }
            </style>
          </head>
          <body>
            <div class="receipt-container">
                ${content.innerHTML}
            </div>
            <script>
                // Auto-print and close
                window.onload = function() {
                    window.print();
                    setTimeout(function() { window.close(); }, 500);
                }
            </script>
          </body>
        </html>
      `);
            printWindow?.document.close();
        }
    };

    // Derived Data
    const taxRate = settings?.taxRate || 5;
    // Base amount comes from (Total - Surge) to reverse calculate tax correctly
    // If nightSurge is present, it's added on TOP of item totals.
    const surgeAmount = (order as any).nightSurge || 0;
    const itemTotal = order.total - surgeAmount; 
    
    const { base, tax } = calculateInclusiveTax(itemTotal, taxRate);
    const orderNumber = formatOrderNumber(order.createdAt || new Date().toISOString(), order.orderNumber, settings);
    const orderDate = new Date().toLocaleDateString('en-GB');
    const orderTime = new Date().toLocaleTimeString('en-GB', {hour: '2-digit', minute:'2-digit'});

    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4 font-mono">
            <div 
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-lg shadow-2xl max-w-md w-full overflow-hidden text-black flex flex-col max-h-[90vh]"
            >
                {/* Actions */}
                <div className="p-4 bg-slate-50 border-b flex gap-3">
                     <button onClick={onClose} className="px-4 py-2 border rounded hover:bg-slate-100">Close</button>
                     <button onClick={handlePrint} className="flex-1 py-2 bg-indigo-600 text-white rounded font-bold hover:bg-indigo-700">🖨️ Print Receipt</button>
                </div>

                {/* Receipt Content - 80mm Preview Wrapper */}
                <div className="flex-1 overflow-auto bg-slate-100 p-4 flex justify-center">
                    <div className="bg-white shadow-sm p-4 w-[78mm] text-xs leading-tight min-h-[100mm] font-mono text-center" ref={componentRef}>
                        
                        {/* Header */}
                        {settings?.logoUrl && (
                            <img src={settings.logoUrl} alt="Logo" className="logo" />
                        )}
                        <div className="title uppercase">{settings?.businessName || 'Urban Feast'}</div>
                        <div className="subtitle">{settings?.address}</div>
                        
                        <div className="subtitle border-bottom pb-2 mb-2">
                            {settings?.gstNumber && <div>GSTIN: {settings.gstNumber}</div>}
                            {settings?.fssaiNumber && <div>FSSAI: {settings.fssaiNumber}</div>}
                        </div>

                        <div className="font-bold text-lg my-2 border-bottom pb-2">TAX INVOICE</div>

                        {/* Order Meta - Grid Layout */}
                        <div className="info-grid py-2">
                            <div>
                                <div className="font-bold">Date: {orderDate}</div>
                                <div>Time: {orderTime}</div>
                            </div>
                            <div className="info-right">
                                <div className="font-bold">Ord #: {orderNumber}</div>
                                <div className="uppercase font-bold">{order.orderType} {order.tableId ? `- T${order.tableId}` : ''}</div>
                            </div>
                        </div>

                        {/* Items Table - Solid Borders */}
                        <table className="w-full text-[12px] mb-2">
                            <thead>
                                <tr>
                                    <th className="w-[45%] text-left">ITEM</th>
                                    <th className="w-[15%] text-center">QTY</th>
                                    <th className="w-[20%] text-right">RATE</th>
                                    <th className="w-[20%] text-right">AMT</th>
                                </tr>
                            </thead>
                            <tbody>
                                {order.items.map((item: any, i: number) => (
                                    <tr key={i}>
                                        <td className="text-left align-top pt-2">
                                            <div className="font-bold">{item.productName}</div>
                                            {item.modifiers?.length > 0 && (
                                                <div className="text-[10px] text-gray-600">
                                                    {item.modifiers.map((m: any) => m.name).join(', ')}
                                                </div>
                                            )}
                                        </td>
                                        <td className="text-center align-top pt-2">{item.quantity}</td>
                                        <td className="text-right align-top pt-2">{item.unitPrice.toFixed(2)}</td>
                                        <td className="text-right align-top pt-2">{(item.unitPrice * item.quantity).toFixed(2)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        
                        {/* Financials */}
                        <div className="financials border-top pt-2 mt-2">
                            <div className="fin-row">
                                <span>Subtotal:</span>
                                <span>{base.toFixed(2)}</span>
                            </div>
                            <div className="fin-row">
                                <span>SGST ({(taxRate/2)}%):</span>
                                <span>{(tax/2).toFixed(2)}</span>
                            </div>
                            <div className="fin-row">
                                <span>CGST ({(taxRate/2)}%):</span>
                                <span>{(tax/2).toFixed(2)}</span>
                            </div>
                            
                            {surgeAmount > 0 && (
                                <div className="fin-row font-bold">
                                    <span>Surge Charge:</span>
                                    <span>{surgeAmount.toFixed(2)}</span>
                                </div>
                            )}

                            <div className="total-row">
                                <span>TOTAL</span>
                                <span>{order.total.toFixed(2)}</span>
                            </div>
                        </div>
                        <div className="text-[10px] text-right italic mt-1">(Inclusive of All Taxes)</div>

                        {/* Note/Token */}
                        {order.tokenNo && (
                            <div className="mt-4 mb-2 border border-black p-2 inline-block">
                                <div className="text-[10px] uppercase">Your Token No</div>
                                <div className="text-2xl font-bold">{order.tokenNo}</div>
                            </div>
                        )}

                        {/* Footer */}
                        <div className="footer flex flex-col items-center">
                            {settings?.menuUrl && (
                                <div className="mb-2">
                                    <div className="p-1 bg-white inline-block border border-black">
                                        <QRCode value={settings.menuUrl} size={64} style={{ height: "auto", maxWidth: "100%", width: "100%" }} viewBox={`0 0 256 256`} />
                                    </div>
                                    <div className="text-[10px] font-bold mt-1">SCAN FOR MENU</div>
                                </div>
                            )}

                            <div className="text-[11px] space-y-1 font-bold">
                                {settings?.phoneNumber && <div>Ph: {settings.phoneNumber}</div>}
                                {settings?.openingHours && <div>Open: {settings.openingHours}</div>}
                                <div className="mt-2 text-sm border-top border-bottom py-1 inline-block">*** THANK YOU VISIT AGAIN ***</div>
                                <div className="text-[9px] text-gray-500 font-normal mt-1">Powered by MAA POS</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
