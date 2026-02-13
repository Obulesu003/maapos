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
                line-height: 1.1; /* Tighter line height */
              }
              .receipt-container {
                padding: 1mm 0;
                width: 100%;
              }
              
              /* Utilities */
              .text-center { text-align: center; }
              .text-right { text-align: right; }
              .text-left { text-align: left; }
              .font-bold { font-weight: 700; }
              .uppercase { text-transform: uppercase; }
              .dashed-line { border-top: 1px dashed #000; margin: 4px 0; width: 100%; }
              .solid-line { border-top: 1px solid #000; margin: 4px 0; width: 100%; }
              
              /* Flex Grid for Compact Layout */
              .flex { display: flex; }
              .items-center { align-items: center; }
              .justify-between { justify-content: space-between; }
              .gap-2 { gap: 8px; }
              
              /* Header - Compact Side-by-Side */
              .header-grid { display: flex; align-items: start; gap: 8px; margin-bottom: 6px; }
              .logo { width: 48px; height: 48px; object-fit: contain; }
              .header-info { flex: 1; text-align: left; }
              .biz-name { font-size: 14px; font-weight: 700; text-transform: uppercase; line-height: 1.1; margin-bottom: 2px; font-family: sans-serif; }
              .biz-meta { font-size: 9px; color: #333; }

              /* Meta Info */
              .meta-row { display: flex; justify-content: space-between; font-size: 10px; margin-bottom: 4px; border-bottom: 1px dashed #000; padding-bottom: 2px; }
              
              /* Tables */
              table { width: 100%; border-collapse: collapse; margin-top: 2px; }
              th { text-align: left; border-bottom: 1px dashed #000; padding-bottom: 2px; font-size: 9px; text-transform: uppercase; }
              td { padding: 2px 0; vertical-align: top; font-size: 11px; }
              
              .col-item { width: 50%; }
              .col-qty { width: 10%; text-align: center; }
              .col-rate { width: 20%; text-align: right; }
              .col-amt { width: 20%; text-align: right; }
              
              /* Financials */
              .financial-grid { margin-top: 4px; width: 100%; font-size: 11px; }
              .financial-row { display: flex; justify-content: space-between; padding: 1px 0; }
              .total-row { font-size: 14px; font-weight: 700; border-top: 1px dashed #000; border-bottom: 1px dashed #000; padding: 4px 0; margin-top: 4px; }
              
              /* Footer - Side-by-Side Compact */
              .footer-grid { display: flex; align-items: center; gap: 10px; margin-top: 8px; padding-top: 4px; border-top: 1px dashed #000; }
              .qr-box { width: 56px; text-align: center; }
              .footer-info { flex: 1; text-align: left; font-size: 9px; line-height: 1.3; }
              .footer-tagline { margin-top: 6px; text-align: center; font-size: 10px; font-weight: bold; }
              
              @media print {
                @page { margin: 0; size: 80mm auto; }
                body { margin: 0; padding: 0 2mm; }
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
                    <div className="bg-white shadow-sm p-4 w-[78mm] text-xs leading-tight min-h-[100mm]" ref={componentRef}>
                        
                        {/* 1. Header: Side-by-Side Logo & Info */}
                        <div className="header-grid">
                            {settings?.logoUrl && (
                                <img src={settings.logoUrl} alt="Logo" className="logo" />
                            )}
                            <div className="header-info">
                                <div className="biz-name">{settings?.businessName || 'Urban Feast'}</div>
                                <div className="biz-meta whitespace-pre-wrap">{settings?.address}</div>
                                <div className="biz-meta mt-1">
                                    {settings?.gstNumber && <span>GSTIN: {settings.gstNumber}</span>}
                                    {settings?.fssaiNumber && <span> | FSSAI: {settings.fssaiNumber}</span>}
                                </div>
                            </div>
                        </div>

                        {/* 2. Meta Info Bar */}
                        <div className="meta-row">
                             <div className="flex flex-col text-left">
                                 <span className="font-bold">ORD #{orderNumber}</span>
                                 <span>{new Date().toLocaleDateString('en-GB')} {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                             </div>
                             <div className="text-right flex flex-col items-end">
                                 <span className="uppercase font-bold">{order.orderType}</span>
                                 {order.tableId && <span>Table: {order.tableId}</span>}
                             </div>
                        </div>
                        
                        {/* 3. Items Table - Compact */}
                        <table className="w-full text-[11px] mb-2">
                            <thead>
                                <tr>
                                    <th className="pb-1 text-left w-[50%]">ITEM</th>
                                    <th className="pb-1 text-center w-[10%]">QTY</th>
                                    <th className="pb-1 text-right w-[20%]">RATE</th>
                                    <th className="pb-1 text-right w-[20%]">AMT</th>
                                </tr>
                            </thead>
                            <tbody>
                                {order.items.map((item: any, i: number) => (
                                    <tr key={i}>
                                        <td className="py-[1px] pr-1 align-top">
                                            <div className="font-medium">{item.productName}</div>
                                            {item.modifiers?.length > 0 && (
                                                <div className="text-[9px] text-gray-500 pl-1 leading-none">
                                                    {item.modifiers.map((m: any) => m.name).join(', ')}
                                                </div>
                                            )}
                                        </td>
                                        <td className="py-[1px] text-center align-top">{item.quantity}</td>
                                        <td className="py-[1px] text-right align-top">{item.unitPrice.toFixed(2)}</td>
                                        <td className="py-[1px] text-right align-top">{(item.unitPrice * item.quantity).toFixed(2)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        <div className="border-t border-dashed border-black mb-1"></div>

                        {/* 4. Financials - Dense */}
                        <div className="flex flex-col items-end text-[11px] space-y-[2px] w-full">
                            <div className="financial-row w-[60%]">
                                <span>Subtotal:</span>
                                <span>{base.toFixed(2)}</span>
                            </div>
                            
                            <div className="financial-row w-[60%]">
                                <span>SGST ({(taxRate/2)}%):</span>
                                <span>{(tax/2).toFixed(2)}</span>
                            </div>

                            <div className="financial-row w-[60%]">
                                <span>CGST ({(taxRate/2)}%):</span>
                                <span>{(tax/2).toFixed(2)}</span>
                            </div>

                            {surgeAmount > 0 && (
                                <div className="financial-row w-[60%] font-bold">
                                    <span>Surge Charge:</span>
                                    <span>{surgeAmount.toFixed(2)}</span>
                                </div>
                            )}
                            
                            {/* Grand Total */}
                            <div className="total-row flex justify-between w-full">
                                <span>TOTAL AMOUNT</span>
                                <span>{order.total.toFixed(2)}</span>
                            </div>
                            <div className="text-[9px] w-full text-right italic">(Inc. All Taxes)</div>
                        </div>

                        {/* 5. Compact Footer */}
                        <div className="footer-grid">
                            {/* QR Section */}
                            {settings?.menuUrl && (
                                <div className="qr-box">
                                    <div className="relative inline-block border p-[2px] rounded-sm">
                                        <QRCode value={settings.menuUrl} size={48} style={{ height: "auto", maxWidth: "100%", width: "100%" }} viewBox={`0 0 256 256`} />
                                        {settings.logoUrl && (
                                            <img src={settings.logoUrl} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 bg-white p-[1px]" alt="lg" />
                                        )}
                                    </div>
                                    <div className="text-[8px] font-bold mt-[1px]">SCAN MENU</div>
                                </div>
                            )}

                            {/* Info Section */}
                            <div className="footer-info">
                                {settings?.phoneNumber && <div className="font-bold">📞 {settings.phoneNumber}</div>}
                                {settings?.openingHours && <div>🕒 {settings.openingHours}</div>}
                                {settings?.socialLinks?.instagram && <div>📸 {settings.socialLinks.instagram}</div>}
                                <div className="mt-1 text-[8px] text-gray-500">
                                    {settings?.tagline || 'Thank you for dining with us!'}
                                </div>
                            </div>
                        </div>
                        
                        <div className="footer-tagline">*** THANK YOU VISIT AGAIN ***</div>
                    </div>
                </div>
            </div>
        </div>
    );
}
