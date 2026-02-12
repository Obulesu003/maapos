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
              
              /* Header */
              .logo { max-width: 60px; max-height: 60px; object-fit: contain; margin: 0 auto 5px; display: block; }
              .header-text { font-size: 16px; font-weight: 700; text-transform: uppercase; margin-bottom: 2px; }
              .address { font-size: 10px; margin-bottom: 4px; white-space: pre-wrap; }
              .tax-invoice { border: 1px solid #000; padding: 2px 8px; font-weight: 700; font-size: 12px; margin: 6px auto; display: inline-block; }
              
              /* Info Grid */
              .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; font-size: 10px; margin-bottom: 6px; }
              
              /* Table & Columns */
              table { width: 100%; border-collapse: collapse; margin-top: 4px; }
              th { text-align: left; border-bottom: 1px dashed #000; padding-bottom: 2px; font-size: 10px; }
              td { padding: 2px 0; vertical-align: top; font-size: 11px; }
              
              .col-item { width: 45%; }
              .col-qty { width: 15%; text-align: center; }
              .col-rate { width: 20%; text-align: right; }
              .col-amt { width: 20%; text-align: right; }
              
              /* Financials */
              .totals-section { margin-top: 6px; text-align: right; font-size: 11px; }
              .total-row { display: flex; justify-content: space-between; margin-bottom: 2px; }
              .grand-total { border-top: 1px dashed #000; border-bottom: 1px dashed #000; padding: 6px 0; margin-top: 4px; font-size: 14px; font-weight: 700; }
              
              /* Footer */
              .footer { margin-top: 10px; text-align: center; font-size: 10px; }
              .qr-container { margin: 8px auto; text-align: center; }
              .phone-bold { font-size: 12px; font-weight: 700; margin-top: 4px; }
              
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
    const { base, tax, total } = calculateInclusiveTax(order.total, taxRate);
    const orderNumber = formatOrderNumber(order.createdAt || new Date().toISOString(), order.orderNumber, settings);

    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4 font-mono">
            <div 
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-lg shadow-2xl max-w-md w-full overflow-hidden text-black flex flex-col max-h-[90vh]"
            >
                {/* On-Screen Preview Styles */}
                <style jsx global>{`
                    @import url('https://fonts.googleapis.com/css2?family=Roboto+Mono:wght@400;500;700&display=swap');
                    .receipt-preview { font-family: 'Roboto Mono', monospace; }
                `}</style>
                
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
                            {settings?.gstNumber && <p>GSTIN: {settings.gstNumber}</p>}
                            {settings?.cin && <p>CIN: {settings.cin}</p>}
                            {settings?.showFssai && settings?.fssaiNumber && <p>FSSAI: {settings.fssaiNumber}</p>}
                        </div>

                        <div className="border border-black px-3 py-1 inline-block my-2 font-bold text-xs uppercase tracking-wide">
                            Tax Invoice
                        </div>
                    </div>

                    {/* Meta Grid */}
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[10px] border-b border-dashed border-black pb-2 mb-2">
                        <div className="text-left">
                            <p>Date: {new Date().toLocaleDateString('en-GB')}</p>
                            <p>Time: {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
                        </div>
                        <div className="text-right">
                            <p className="font-bold"># {orderNumber}</p>
                            <p>{order.tableId ? `Table: ${order.tableId}` : order.orderType.toUpperCase()}</p>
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

                    {/* Financials (Inclusive Breakdown) */}
                    <div className="flex flex-col items-end text-[11px] space-y-1">
                        <div className="flex justify-between w-full max-w-[70%]">
                            <span>Subtotal (Base):</span>
                            <span>{base.toFixed(2)}</span>
                        </div>
                        
                        {/* SGST 2.5% */}
                        <div className="flex justify-between w-full max-w-[70%]">
                            <span>SGST ({(taxRate/2)}%):</span>
                            <span>{(tax/2).toFixed(2)}</span>
                        </div>

                        {/* CGST 2.5% */}
                        <div className="flex justify-between w-full max-w-[70%]">
                            <span>CGST ({(taxRate/2)}%):</span>
                            <span>{(tax/2).toFixed(2)}</span>
                        </div>
                        
                        {/* Grand Total */}
                        <div className="flex justify-between w-full max-w-[100%] border-t border-b border-dashed border-black py-2 mt-2 font-bold text-base">
                            <span>TOTAL</span>
                            <span>{order.total.toFixed(2)}</span>
                        </div>
                        <div className="text-[9px] text-center w-full italic mt-1">(Inclusive of all taxes)</div>
                    </div>

                    {/* Footer */}
                    <div className="mt-4 text-center">
                        {/* QR Code */}
                         {settings?.menuUrl && (
                            <div className="flex flex-col items-center mb-2">
                                <div style={{ background: 'white', padding: '5px' }}>
                                    <QRCode value={settings.menuUrl} size={64} style={{ height: "auto", maxWidth: "100%", width: "100%" }} viewBox={`0 0 256 256`} />
                                </div>
                                <span className="text-[10px] mt-1 font-bold">SCAN FOR MENU</span>
                            </div>
                        )}

                        {/* Social Links */}
                        {settings?.showSocialLinks && settings?.socialLinks && (
                            <div className="text-[10px] space-y-0.5 mb-2">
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
