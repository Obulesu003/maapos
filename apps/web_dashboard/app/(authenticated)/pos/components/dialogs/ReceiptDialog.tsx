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
                font-size: 11px;
                color: #000;
                line-height: 1.3;
              }
              .receipt-container {
                padding: 2mm 0;
                width: 100%;
                text-align: center;
              }
              
              /* Universal Box Sizing */
              * { box-sizing: border-box; }
              
              /* Utilities */
              .text-center { text-align: center; }
              .text-right { text-align: right; }
              .text-left { text-align: left; }
              .font-bold { font-weight: 700; }
              .uppercase { text-transform: uppercase; }
              .block { display: block; }
              
              /* Boxed Sections */
              .section-box { border: 1px solid #000; padding: 4px; margin-bottom: 4px; text-align: left; }
              .section-box.center { text-align: center; }
              
              /* Header */
              .logo { max-width: 50px; max-height: 50px; margin: 0 auto 4px; object-fit: contain; filter: grayscale(100%); }
              .title { font-size: 14px; font-weight: bold; margin-bottom: 2px; }
              .subtitle { font-size: 11px; margin-bottom: 2px; white-space: pre-wrap; }
              
              /* Grid Layouts */
              .grid-row { display: flex; justify-content: space-between; }
              
              /* Tables with Full Borders */
              table { width: 100%; border-collapse: collapse; margin-bottom: 4px; border: 1px solid #000; }
              th { text-align: left; border: 1px solid #000; padding: 4px 2px; font-size: 10px; text-transform: uppercase; background: #f0f0f0; -webkit-print-color-adjust: exact; }
              td { border: 1px solid #000; padding: 4px 2px; vertical-align: top; font-size: 11px; }
              
              /* Financials Table - Specific Styling */
              .financial-table td { padding: 2px 4px; }
              .financial-label { text-align: right; width: 60%; font-weight: normal; }
              .financial-value { text-align: right; width: 40%; font-weight: normal; }
              .total-row td { font-weight: bold; font-size: 14px; padding: 6px 4px; border-top: 2px solid #000; }

              /* Footer */
              .footer { margin-top: 8px; font-size: 10px; padding-top: 4px; border-top: 1px solid #000; }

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
                        
                        {/* Header Box */}
                        <div className="section-box center">
                            {settings?.logoUrl && (
                                <img src={settings.logoUrl} alt="Logo" className="logo" />
                            )}
                            <div className="title uppercase">{settings?.businessName || 'Urban Feast'}</div>
                            <div className="subtitle">{settings?.address}</div>
                            {settings?.gstNumber && <div className="subtitle">GSTIN: {settings.gstNumber}</div>}
                            {settings?.fssaiNumber && <div className="subtitle">FSSAI: {settings.fssaiNumber}</div>}
                            <div className="font-bold border-top border-black mt-2 pt-1">TAX INVOICE</div>
                        </div>

                        {/* Order Meta Box */}
                        <div className="section-box">
                            <div className="grid-row">
                                <span>Date: {orderDate}</span>
                                <span>Time: {orderTime}</span>
                            </div>
                            <div className="grid-row border-top border-black mt-1 pt-1">
                                <span>Ord #: {orderNumber}</span>
                            </div>
                            <div className="grid-row border-top border-black mt-1 pt-1 font-bold">
                                <span className="uppercase">{order.orderType}</span>
                                {order.tableId && <span>Table: {order.tableId}</span>}
                            </div>
                        </div>

                        {/* Items Table - Full Grid */}
                        <table className="w-full text-[11px]">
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
                                        <td className="text-left align-top">
                                            <div className="font-bold">{item.productName}</div>
                                            {item.modifiers?.length > 0 && (
                                                <div className="text-[10px] text-gray-600">
                                                    {item.modifiers.map((m: any) => m.name).join(', ')}
                                                </div>
                                            )}
                                        </td>
                                        <td className="text-center align-top">{item.quantity}</td>
                                        <td className="text-right align-top">{item.unitPrice.toFixed(2)}</td>
                                        <td className="text-right align-top">{(item.unitPrice * item.quantity).toFixed(2)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        
                        {/* Financials Table - Fully Bordered */}
                        <table className="w-full text-[11px] financial-table">
                            <tbody>
                                <tr>
                                    <td className="financial-label">Subtotal</td>
                                    <td className="financial-value">{base.toFixed(2)}</td>
                                </tr>
                                <tr>
                                    <td className="financial-label">SGST ({(taxRate/2)}%)</td>
                                    <td className="financial-value">{(tax/2).toFixed(2)}</td>
                                </tr>
                                <tr>
                                    <td className="financial-label">CGST ({(taxRate/2)}%)</td>
                                    <td className="financial-value">{(tax/2).toFixed(2)}</td>
                                </tr>
                                {surgeAmount > 0 && (
                                    <tr>
                                        <td className="financial-label font-bold">Surge Charge</td>
                                        <td className="financial-value font-bold">{surgeAmount.toFixed(2)}</td>
                                    </tr>
                                )}
                                <tr className="total-row">
                                    <td className="financial-label">TOTAL</td>
                                    <td className="financial-value">{order.total.toFixed(2)}</td>
                                </tr>
                            </tbody>
                        </table>

                        <div className="text-[10px] text-right italic mt-1 mb-2">(Inclusive of All Taxes)</div>

                        {/* Token Box */}
                        {order.tokenNo && (
                            <div className="section-box center">
                                <div className="text-[10px] uppercase">Your Token No</div>
                                <div className="text-2xl font-bold">{order.tokenNo}</div>
                            </div>
                        )}

                        {/* Footer */}
                        <div className="footer flex flex-col items-center">
                           {settings?.menuUrl && (
                                <div className="mb-2 p-1 border border-black inline-block">
                                    <QRCode value={settings.menuUrl} size={64} style={{ height: "auto", maxWidth: "100%", width: "100%" }} viewBox={`0 0 256 256`} />
                                    <div className="text-[9px] font-bold mt-1 text-center">SCAN MENU</div>
                                </div>
                            )}

                            <div className="text-[11px] font-bold text-center">
                                {settings?.phoneNumber && <div>Ph: {settings.phoneNumber}</div>}
                                {settings?.openingHours && <div>Open: {settings.openingHours}</div>}
                                <div className="mt-2 border-top border-black pt-1 block w-full">*** THANK YOU VISIT AGAIN ***</div>
                                <div className="text-[9px] text-gray-500 font-normal mt-1">Powered by MAA POS</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
