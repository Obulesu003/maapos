/**
 * Zustand store for printer configuration.
 *
 * Holds the selected receipt and KOT printers, loaded from outlet settings.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Printer, PrinterConfig } from './printer-service';

interface PrinterStoreState {
  /** Currently selected receipt printer */
  receiptPrinter: Printer | null;
  /** Currently selected KOT printer */
  kotPrinter: Printer | null;

  /** Set the receipt printer */
  setReceiptPrinter: (printer: Printer | null) => void;
  /** Set the KOT printer */
  setKotPrinter: (printer: Printer | null) => void;
  /** Load printer config from outlet settings */
  loadFromConfig: (config: PrinterConfig) => void;
  /** Export current state as PrinterConfig for saving to outlet settings */
  toConfig: () => PrinterConfig;
}

export const usePrinterStore = create<PrinterStoreState>()(
  persist(
    (set, get) => ({
      receiptPrinter: null,
      kotPrinter: null,

      setReceiptPrinter: (printer) => set({ receiptPrinter: printer }),
      setKotPrinter: (printer) => set({ kotPrinter: printer }),

      loadFromConfig: (config) =>
        set({
          receiptPrinter: config.receipt ?? null,
          kotPrinter: config.kot ?? null,
        }),

      toConfig: () => ({
        receipt: get().receiptPrinter,
        kot: get().kotPrinter,
      }),
    }),
    {
      name: 'printer-config',
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
