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
                width: 78mm; /* 80mm printer paper */
                font-size: 11px;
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
              .dashed-line { border-top: 1px dashed #000; margin: 4px 0; width: 100%; }
              .flex { display: flex; justify-content: space-between; }
              .flex-col { display: flex; flex-direction: column; }
              
              /* Header */
              .logo { max-width: 60px; max-height: 60px; object-fit: contain; margin: 0 auto 5px; display: block; }
              .tax-invoice { border: 1px solid #000; padding: 2px 8px; font-weight: 700; font-size: 12px; margin: 6px auto; display: inline-block; }
              
              /* Info Grid - Side by Side */
              .meta-row { display: flex; justify-content: space-between; font-size: 10px; margin-bottom: 2px; }
              
              /* Table & Columns */
              table { width: 100%; border-collapse: collapse; margin-top: 4px; }
              th { text-align: left; border-bottom: 1px dashed #000; padding-bottom: 2px; font-size: 10px; }
              td { padding: 2px 0; vertical-align: top; font-size: 11px; }
              
              .col-item { width: 45%; }
              .col-qty { width: 15%; text-align: center; }
              .col-rate { width: 20%; text-align: right; }
              .col-amt { width: 20%; text-align: right; }
              
              /* Financials Table Style */
              .financial-grid { margin-top: 6px; width: 100%; font-size: 11px; }
              .financial-row { display: flex; justify-content: space-between; padding: 1px 0; }
              
              /* Footer */
              .footer { margin-top: 10px; text-align: center; font-size: 10px; }
              .qr-container { margin: 8px auto; text-align: center; position: relative; width: 64px; height: 64px; }
              .qr-logo { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 16px; height: 16px; background: white; padding: 1px; border-radius: 2px; }
              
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
                     <button onClick={handlePrint} className="flex-1 py-2 bg-indigo-600 text-white rounded font-bold hover:bg-indigo-700">🖨️ Print Enterprise Receipt</button>
                </div>

                {/* Receipt Content */}
                <div className="flex-1 overflow-auto p-4 bg-white receipt-preview text-xs leading-tight" ref={componentRef}>
                    
                    {/* Header */}
                    <div className="text-center">
                        {settings?.logoUrl && <img src={settings.logoUrl} alt="Logo" className="mx-auto max-h-[60px] object-contain mb-2" />}
                        <h1 className="text-base font-bold uppercase">{settings?.businessName || 'Urban Feast'}</h1>
                        {settings?.tagline && <p className="italic text-[10px] mb-1">{settings.tagline}</p>}
                        <div className="text-[10px] whitespace-pre-wrap px-4 mb-2">{settings?.address}</div>
                        
                        <div className="text-[10px] space-y-0.5">
                            {settings?.gstNumber && <span>GSTIN: {settings.gstNumber}</span>}
                            {settings?.cin && <span> | CIN: {settings.cin}</span>}
                            {settings?.showFssai && settings?.fssaiNumber && <div>FSSAI: {settings.fssaiNumber}</div>}
                        </div>

                        <div className="border border-black px-3 py-1 inline-block my-2 font-bold text-xs uppercase tracking-wide">
                            Tax Invoice
                        </div>
                    </div>

                    {/* Meta Info - Cleaner Layout */}
                    <div className="border-b border-dashed border-black pb-2 mb-2">
                         <div className="flex justify-between items-end mb-1">
                             <div className="text-left">
                                 <div className="font-bold text-base"># {orderNumber}</div>
                                 <div className="flex gap-2">
                                     <span>Date: {new Date().toLocaleDateString('en-GB')}</span>
                                     <span>Time: {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                                 </div>
                             </div>
                             <div className="text-right">
                                 <div className="font-bold uppercase bg-black text-white px-2 py-0.5 rounded-sm">{order.tableId ? `Table ${order.tableId}` : order.orderType}</div>
                             </div>
                         </div>
                    </div>

                    {/* Items Table */}
                    <table className="w-full text-[11px] mb-2">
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
                                        {item.modifiers?.length > 0 && (
                                            <div className="text-[9px] text-gray-600 pl-2">
                                                {item.modifiers.map((m: any) => m.name).join(', ')}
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

                    {/* Financials (Improved Grid Layout) */}
                    <div className="flex flex-col items-end text-[11px] space-y-0.5 w-full">
                        <div className="flex justify-between w-full max-w-[60%]">
                            <span>Subtotal (Base):</span>
                            <span>{base.toFixed(2)}</span>
                        </div>
                        
                        {/* SGST 2.5% */}
                        <div className="flex justify-between w-full max-w-[60%]">
                            <span>SGST ({(taxRate/2)}%):</span>
                            <span>{(tax/2).toFixed(2)}</span>
                        </div>

                        {/* CGST 2.5% */}
                        <div className="flex justify-between w-full max-w-[60%]">
                            <span>CGST ({(taxRate/2)}%):</span>
                            <span>{(tax/2).toFixed(2)}</span>
                        </div>

                        {/* Surge Charge Row - Explicitly Shown */}
                        {surgeAmount > 0 && (
                            <div className="flex justify-between w-full max-w-[60%] font-bold">
                                <span>Night Surge/Charge:</span>
                                <span>{surgeAmount.toFixed(2)}</span>
                            </div>
                        )}
                        
                        {/* Grand Total */}
                        <div className="flex justify-between w-full border-t border-b border-dashed border-black py-2 mt-2 font-bold text-lg">
                            <span>TOTAL</span>
                            <span>{order.total.toFixed(2)}</span>
                        </div>
                        <div className="text-[9px] text-center w-full italic mt-1">(Inclusive of all taxes)</div>
                    </div>

                    {/* Footer */}
                    <div className="mt-4 text-center">
                        {/* QR Code with Logo Overlay */}
                         {settings?.menuUrl && (
                            <div className="flex flex-col items-center mb-2">
                                <div className="qr-container bg-white p-1 relative">
                                    <QRCode value={settings.menuUrl} size={64} style={{ height: "auto", maxWidth: "100%", width: "100%" }} viewBox={`0 0 256 256`} />
                                    {/* Logo Overlay */}
                                    {settings.logoUrl && (
                                        <img 
                                            src={settings.logoUrl} 
                                            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 bg-white p-[1px] rounded-sm object-contain"
                                            alt="Logo"
                                        />
                                    )}
                                </div>
                                <span className="text-[10px] mt-1 font-bold">SCAN FOR MENU</span>
                            </div>
                        )}

                        {/* Social Links */}
                        {settings?.showSocialLinks && settings?.socialLinks && (
                            <div className="text-[10px] space-y-0.5 mb-2 flex justify-center gap-3">
                                {settings.socialLinks.instagram && <div>📸 {settings.socialLinks.instagram}</div>}
                                {settings.socialLinks.facebook && <div>fb {settings.socialLinks.facebook}</div>}
                            </div>
                        )}

                        {/* Contact */}
                        {settings?.openingHours && <div className="text-[10px] mb-1">🕒 {settings.openingHours}</div>}
                        {settings?.phoneNumber && <div className="text-[12px] font-bold mb-2">📞 {settings.phoneNumber}</div>}

                        <p className="text-[10px] font-bold">*** THANK YOU VISIT AGAIN ***</p>
                        <p className="mt-2 text-gray-400 text-[8px]">Powered by MAA POS</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
