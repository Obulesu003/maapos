'use client';

import { useRef, useState, useCallback } from 'react';
import { useReactToPrint } from 'react-to-print';
import { useOutletSettings } from '../../../../lib/useOutletSettings';
import QRCode from 'react-qr-code';
import {
  getPrinterService,
  isNativePlatform,
  encodeReceipt,
  usePrinterStore,
} from '@/app/lib/printer';
import type { ReceiptData } from '@/app/lib/print-service';

/* ── Helpers ───────────────────────────────────────────────── */

const SOCIAL_LABELS: Record<string, string> = {
    instagram: 'IG',
    facebook: 'FB',
    google: 'G',
    zomato: 'Z',
    swiggy: 'S',
};

function extractHandle(url: string): string {
    try {
        const path = new URL(url).pathname.replace(/\/$/, '');
        const handle = path.split('/').pop() || '';
        return handle ? `@${handle}` : url;
    } catch {
        return url;
    }
}

function formatOrderNumber(format: string | undefined, orderNumber: string | number): string {
    const num = String(orderNumber);
    // If the order number already contains non-digit characters (i.e. already formatted
    // by the backend RPC), return it as-is to avoid double-formatting.
    if (/\D/.test(num)) return num;
    // Plain numeric sequence — apply the client-side format template
    if (!format) return num;
    const prefix = 'OUT'; // fallback; real prefix comes from backend
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = String(now.getFullYear());
    return format
        .replace(/\{PREFIX\}/g, prefix)
        .replace(/\{DATE\}/g, `${dd}${mm}${yyyy.slice(2)}`)
        .replace(/\{YYYY\}/g, yyyy)
        .replace(/\{MM\}/g, mm)
        .replace(/\{DD\}/g, dd)
        .replace(/\{SEQ\}/g, num.padStart(4, '0'))
        .replace(/\{DAILY_SEQ\}/g, num.padStart(3, '0'));
}

/* ── Component ─────────────────────────────────────────────── */

interface ReceiptDialogProps {
    order: any;
    onClose: () => void;
}

export default function ReceiptDialog({ order, onClose }: ReceiptDialogProps) {
    const componentRef = useRef<HTMLDivElement>(null);
    const { settings } = useOutletSettings();
    const [printError, setPrintError] = useState<string | null>(null);
    const [isPrinting, setIsPrinting] = useState(false);
    const receiptPrinter = usePrinterStore((s) => s.receiptPrinter);

    const handleBrowserPrint = useReactToPrint({
        contentRef: componentRef,
        pageStyle: `
            @page { margin: 0; size: 80mm auto; }
            body {
                font-family: 'Courier New', 'Lucida Console', monospace;
                margin: 0;
                padding: 8px 12px;
                font-size: 12px;
                color: #000;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
            table { width: 100%; border-collapse: collapse; }
            th, td { padding: 3px 0; font-size: 12px; }
        `,
    });

    const handlePrint = useCallback(async () => {
        if (!isNativePlatform()) {
            handleBrowserPrint();
            return;
        }

        // Native (Capacitor) path — use ESC/POS thermal printing
        setPrintError(null);
        setIsPrinting(true);
        try {
            if (!receiptPrinter) {
                setPrintError('No receipt printer configured. Go to Settings → Printers to set one up.');
                return;
            }

            const subtotal = order.subtotal ?? (order.total - (order.tax || 0) + (order.discount || 0));
            const receiptData: ReceiptData & { menuLinkUrl?: string } = {
                restaurantName: settings.name || 'Restaurant',
                address: settings.address || '',
                phone: settings.phone || '',
                gstIn: settings.gstNumber || '',
                fssaiNumber: settings.fssaiNumber || '',
                orderNumber: formatOrderNumber(settings.orderFormat, order.orderNumber),
                date: new Date().toISOString(),
                table: order.table || undefined,
                type: order.orderType || 'dine-in',
                items: order.items.map((item: any) => ({
                    name: item.productName,
                    quantity: item.quantity,
                    price: item.unitPrice,
                    total: item.unitPrice * item.quantity,
                })),
                subtotal,
                tax: order.tax || 0,
                discount: order.discount || 0,
                total: order.total,
                customerName: order.customerName,
                paymentMethod: order.paymentMethod,
                logoUrl: settings.logoUrl,
                menuLinkUrl: settings.menuLinkUrl || undefined,
            };

            const escposBytes = encodeReceipt(receiptData);
            const svc = getPrinterService(receiptPrinter.type);
            if (!svc.isConnected()) {
                await svc.connect(receiptPrinter);
            }
            await svc.print(escposBytes);
        } catch (err: any) {
            console.error('Thermal print failed:', err);
            setPrintError(
                err?.message || 'Printing failed. Check that your printer is on and in range.',
            );
        } finally {
            setIsPrinting(false);
        }
    }, [handleBrowserPrint, receiptPrinter, order, settings]);

    const restaurantName = settings.name || 'Restaurant';
    const taxAmount = order.tax || 0;
    const cgst = Math.round((taxAmount / 2) * 100) / 100;
    const sgst = Math.round((taxAmount - cgst) * 100) / 100;
    const displayOrderNumber = formatOrderNumber(settings.orderFormat, order.orderNumber);

    // Social media handles
    const socialEntries = Object.entries(settings.socialLinks || {})
        .filter(([, url]) => url && String(url).trim() !== '')
        .map(([platform, url]) => ({
            label: SOCIAL_LABELS[platform] || platform.slice(0, 2).toUpperCase(),
            handle: extractHandle(String(url)),
        }));

    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4">
            <div className="bg-white rounded-lg shadow-2xl max-w-md w-full overflow-hidden text-slate-900 flex flex-col max-h-[90vh]">

                {/* ── Receipt Preview (Scrollable) ──────────────── */}
                <div
                    className="flex-1 overflow-auto bg-white"
                    ref={componentRef}
                    style={{ padding: '16px 20px', fontFamily: "'Courier New', monospace", color: '#000' }}
                >

                    {/* ─── 1. HEADER ─────────────────────────── */}
                    <div style={{ textAlign: 'center', marginBottom: 8 }}>
                        {settings.logoUrl && /^https?:\/\//.test(settings.logoUrl) && (
                            <img
                                src={settings.logoUrl}
                                alt="logo"
                                style={{ height: 48, maxWidth: '60%', objectFit: 'contain', margin: '0 auto 6px' }}
                            />
                        )}
                        <div style={{ fontSize: 18, fontWeight: 'bold', letterSpacing: 2, textTransform: 'uppercase' }}>
                            {restaurantName}
                        </div>
                        {settings.address && (
                            <div style={{ fontSize: 10, color: '#555', marginTop: 2 }}>{settings.address}</div>
                        )}
                        {settings.phone && (
                            <div style={{ fontSize: 10, color: '#555' }}>Ph: {settings.phone}</div>
                        )}
                        {settings.gstNumber && (
                            <div style={{ fontSize: 10, color: '#333', fontWeight: 600, marginTop: 2 }}>
                                GSTIN: {settings.gstNumber}
                            </div>
                        )}
                        {settings.fssaiNumber && (
                            <div style={{ fontSize: 10, color: '#666' }}>FSSAI: {settings.fssaiNumber}</div>
                        )}
                    </div>

                    {/* ─── Separator ──────────────────────────── */}
                    <div style={{ borderBottom: '1px dashed #999', margin: '6px 0' }} />

                    {/* ─── 2. ORDER INFO ──────────────────────── */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, margin: '6px 0' }}>
                        <span style={{ fontWeight: 'bold' }}>{displayOrderNumber}</span>
                        <span style={{ color: '#555' }}>{new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                    </div>
                    {order.table && (
                        <div style={{ fontSize: 11, color: '#555', marginBottom: 4 }}>
                            Table: <strong>{order.table}</strong>
                        </div>
                    )}

                    {/* ─── Separator ──────────────────────────── */}
                    <div style={{ borderBottom: '2px dashed #333', margin: '6px 0' }} />

                    {/* ─── 3. ITEMS TABLE ─────────────────────── */}
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                        <thead>
                            <tr>
                                <th style={{ textAlign: 'left', paddingBottom: 4, fontSize: 11, fontWeight: 'bold' }}>ITEM</th>
                                <th style={{ textAlign: 'center', paddingBottom: 4, fontSize: 11, fontWeight: 'bold', width: 32 }}>QTY</th>
                                <th style={{ textAlign: 'right', paddingBottom: 4, fontSize: 11, fontWeight: 'bold', width: 64 }}>AMT</th>
                            </tr>
                        </thead>
                        <tbody>
                            {order.items.map((item: any, i: number) => (
                                <tr key={i} style={{ borderBottom: '1px dashed #ddd' }}>
                                    <td style={{ padding: '4px 0' }}>
                                        <div style={{ fontWeight: 600, fontSize: 12 }}>{item.productName}</div>
                                        {item.modifiers && item.modifiers.length > 0 && (
                                            <div style={{ fontSize: 9, color: '#777', paddingLeft: 8 }}>
                                                + {item.modifiers.map((m: any) => m.name).join(', ')}
                                            </div>
                                        )}
                                    </td>
                                    <td style={{ textAlign: 'center', padding: '4px 0', fontSize: 12 }}>{item.quantity}</td>
                                    <td style={{ textAlign: 'right', padding: '4px 0', fontSize: 12 }}>
                                        {(item.unitPrice * item.quantity).toFixed(2)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {/* ─── 4. TOTALS ──────────────────────────── */}
                    <div style={{ borderTop: '2px dashed #333', marginTop: 8, paddingTop: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 3 }}>
                            <span>Subtotal</span>
                            <span>{(order.total + (order.discount || 0) - taxAmount).toFixed(2)}</span>
                        </div>

                        {order.nightSurge > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#b45309', marginBottom: 2 }}>
                                <span>Night Surcharge</span>
                                <span>+{order.nightSurge.toFixed(2)}</span>
                            </div>
                        )}

                        {order.discount > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#16a34a', marginBottom: 2 }}>
                                <span>Discount</span>
                                <span>-{order.discount.toFixed(2)}</span>
                            </div>
                        )}

                        {taxAmount > 0 && (
                            <>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#777', marginBottom: 1 }}>
                                    <span>CGST (2.5%)</span>
                                    <span>{cgst.toFixed(2)}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#777', marginBottom: 4 }}>
                                    <span>SGST (2.5%)</span>
                                    <span>{sgst.toFixed(2)}</span>
                                </div>
                            </>
                        )}

                        {/* Grand Total */}
                        <div style={{
                            borderTop: '2px solid #000',
                            marginTop: 4,
                            paddingTop: 6,
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: 18,
                            fontWeight: 'bold',
                        }}>
                            <span>TOTAL</span>
                            <span>₹{order.total.toFixed(2)}</span>
                        </div>

                        {taxAmount > 0 && (
                            <div style={{ textAlign: 'center', fontSize: 9, color: '#999', marginTop: 2 }}>
                                (Incl. GST ₹{taxAmount.toFixed(2)})
                            </div>
                        )}
                    </div>

                    {/* ─── 5. PAYMENT ─────────────────────────── */}
                    {order.paymentMethod && (
                        <div style={{ textAlign: 'center', marginTop: 10, fontSize: 12 }}>
                            <span style={{ color: '#555' }}>Paid via </span>
                            <span style={{
                                fontWeight: 'bold',
                                padding: '2px 8px',
                                border: '1px solid #333',
                                borderRadius: 3,
                                fontSize: 11,
                                letterSpacing: 1,
                            }}>
                                {order.paymentMethod === 'borrow' ? 'CREDIT / UDHAR' : order.paymentMethod.toUpperCase()}
                            </span>
                        </div>
                    )}

                    {order.paymentMethod === 'borrow' && (
                        <div style={{
                            margin: '8px 0',
                            border: '1px dashed #999',
                            borderRadius: 4,
                            padding: '6px 8px',
                            textAlign: 'center',
                            fontSize: 11,
                        }}>
                            <div style={{ fontWeight: 600, color: '#333' }}>This order is on credit</div>
                            {order.outstandingBalance !== undefined && (
                                <div style={{ color: '#777', fontSize: 10, marginTop: 2 }}>
                                    Outstanding: ₹{Number(order.outstandingBalance).toFixed(2)}
                                </div>
                            )}
                        </div>
                    )}

                    {/* ─── Separator ──────────────────────────── */}
                    <div style={{ borderBottom: '1px dashed #999', margin: '10px 0 8px' }} />

                    {/* ─── 6. FOOTER ──────────────────────────── */}
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
                            Thank you for visiting!
                        </div>

                        {/* Menu QR Code */}
                        {settings.menuLinkUrl && (
                            <div style={{ margin: '8px auto', display: 'inline-block' }}>
                                <QRCode
                                    value={settings.menuLinkUrl}
                                    size={80}
                                    bgColor="#FFFFFF"
                                    fgColor="#000000"
                                    level="M"
                                />
                                <div style={{ fontSize: 9, color: '#777', marginTop: 3 }}>Scan for Menu</div>
                            </div>
                        )}

                        {/* Social Media Handles */}
                        {socialEntries.length > 0 && (
                            <div style={{ fontSize: 9, color: '#666', marginTop: 6, lineHeight: 1.6 }}>
                                {socialEntries.map((s, i) => (
                                    <span key={s.label}>
                                        {i > 0 && <span style={{ margin: '0 4px', color: '#bbb' }}>|</span>}
                                        <strong>{s.label}</strong>: {s.handle}
                                    </span>
                                ))}
                            </div>
                        )}

                        <div style={{ fontSize: 8, color: '#bbb', marginTop: 8 }}>
                            *** {restaurantName} ***
                        </div>
                    </div>
                </div>

                {/* ── Actions ──────────────────────────────────── */}
                <div className="p-4 bg-slate-50 border-t">
                    {printError && (
                        <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                            <p>{printError}</p>
                            <button
                                onClick={() => setPrintError(null)}
                                className="mt-1 text-red-500 underline text-xs"
                            >
                                Dismiss
                            </button>
                        </div>
                    )}
                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            className="flex-1 py-3 px-4 rounded-lg border border-slate-300 text-slate-700 font-medium hover:bg-slate-100"
                        >
                            Close
                        </button>
                        <button
                            onClick={handlePrint}
                            disabled={isPrinting}
                            className="flex-1 py-3 px-4 rounded-lg bg-indigo-600 text-white font-bold hover:bg-indigo-500 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isPrinting ? 'Printing...' : 'Print Receipt'}
                        </button>
                    </div>
                </div>

            </div>
        </div>
    );
}
