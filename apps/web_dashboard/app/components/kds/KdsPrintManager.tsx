'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import KotTicket, { KOT_PRINT_STYLES } from './KotTicket';
import type { KdsOrder } from '../../lib/kds-types';

const STORAGE_KEY_AUTOPRINT = 'maa_kds_autoprint';

interface KdsPrintManagerProps {
  orders: KdsOrder[];
  stationName: string;
  onKotPrinted?: (orderId: string) => void;
}

export default function KdsPrintManager({
  orders,
  stationName,
  onKotPrinted,
}: KdsPrintManagerProps) {
  const [autoPrint, setAutoPrint] = useState(false);
  const [printingOrderId, setPrintingOrderId] = useState<string | null>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const printedOrderIds = useRef<Set<string>>(new Set());

  // Load auto-print preference
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY_AUTOPRINT);
    if (saved !== null) {
      setAutoPrint(saved === 'true');
    }
  }, []);

  const toggleAutoPrint = useCallback(() => {
    setAutoPrint((prev) => {
      const next = !prev;
      localStorage.setItem(STORAGE_KEY_AUTOPRINT, String(next));
      return next;
    });
  }, []);

  // Print a specific order
  const printOrder = useCallback(
    (orderId: string) => {
      setPrintingOrderId(orderId);
      // Allow React to render the KotTicket, then trigger print
      requestAnimationFrame(() => {
        setTimeout(() => {
          window.print();
          printedOrderIds.current.add(orderId);
          if (onKotPrinted) {
            onKotPrinted(orderId);
          }
          setPrintingOrderId(null);
        }, 100);
      });
    },
    [onKotPrinted]
  );

  // Auto-print new orders
  useEffect(() => {
    if (!autoPrint) return;

    for (const order of orders) {
      if (!printedOrderIds.current.has(order.id)) {
        printOrder(order.id);
        break; // Print one at a time
      }
    }
  }, [orders, autoPrint, printOrder]);

  const orderToPrint = printingOrderId
    ? orders.find((o) => o.id === printingOrderId)
    : null;

  return (
    <>
      {/* Print styles */}
      <style dangerouslySetInnerHTML={{ __html: KOT_PRINT_STYLES }} />

      {/* Hidden print container */}
      {orderToPrint && (
        <div className="kot-print-container" style={{ position: 'fixed', left: '-9999px', top: 0 }}>
          <KotTicket ref={printRef} order={orderToPrint} stationName={stationName} />
        </div>
      )}
    </>
  );
}

// Export sub-components for use in KDS page

export function AutoPrintToggle({
  autoPrint,
  onToggle,
}: {
  autoPrint: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all min-h-[40px] ${
        autoPrint
          ? 'bg-emerald-600/20 text-emerald-400'
          : 'bg-slate-800/60 text-slate-400 hover:bg-slate-700'
      }`}
      title={autoPrint ? 'Auto-print: ON' : 'Auto-print: OFF'}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="6 9 6 2 18 2 18 9" />
        <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
        <rect x="6" y="14" width="12" height="8" />
      </svg>
      {autoPrint ? 'Auto-print ON' : 'Auto-print'}
    </button>
  );
}

export function ReprintButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800/60 text-slate-400 hover:bg-slate-700 hover:text-white transition-all min-h-[36px]"
      title="Reprint KOT"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="6 9 6 2 18 2 18 9" />
        <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
        <rect x="6" y="14" width="12" height="8" />
      </svg>
      Print
    </button>
  );
}

// Hook for managing print state externally
export function useKdsPrint(stationName: string, onKotPrinted?: (orderId: string) => void) {
  const [autoPrint, setAutoPrint] = useState(false);
  const [printingOrderId, setPrintingOrderId] = useState<string | null>(null);
  const printedOrderIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY_AUTOPRINT);
    if (saved !== null) {
      setAutoPrint(saved === 'true');
    }
  }, []);

  const toggleAutoPrint = useCallback(() => {
    setAutoPrint((prev) => {
      const next = !prev;
      localStorage.setItem(STORAGE_KEY_AUTOPRINT, String(next));
      return next;
    });
  }, []);

  const printOrder = useCallback(
    (orderId: string) => {
      setPrintingOrderId(orderId);
      requestAnimationFrame(() => {
        setTimeout(() => {
          window.print();
          printedOrderIds.current.add(orderId);
          if (onKotPrinted) {
            onKotPrinted(orderId);
          }
          setPrintingOrderId(null);
        }, 100);
      });
    },
    [onKotPrinted]
  );

  const autoPrintNewOrders = useCallback(
    (orders: KdsOrder[]) => {
      if (!autoPrint) return;
      for (const order of orders) {
        if (!printedOrderIds.current.has(order.id)) {
          printOrder(order.id);
          break;
        }
      }
    },
    [autoPrint, printOrder]
  );

  return {
    autoPrint,
    toggleAutoPrint,
    printOrder,
    printingOrderId,
    autoPrintNewOrders,
  };
}
