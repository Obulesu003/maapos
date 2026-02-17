/**
 * Printer module barrel export + factory.
 *
 * Usage:
 *   import { getPrinterService, usePrinterStore } from '@/app/lib/printer';
 *   const svc = getPrinterService('bluetooth');
 *   await svc.print(escposBytes);
 */

export type { Printer, PrinterType, PrinterConfig, PrinterService } from './printer-service';
export { BrowserPrinterService } from './browser-printer';
export { BluetoothPrinterService } from './bluetooth-printer';
export { NetworkPrinterService } from './network-printer';
export { usePrinterStore } from './printer-store';
export { encodeReceipt, encodeKOT } from './escpos-encoder';
export type { KOTData, KOTItem, PaperWidth } from './escpos-encoder';

import type { PrinterService, PrinterType } from './printer-service';
import { BrowserPrinterService } from './browser-printer';
import { BluetoothPrinterService } from './bluetooth-printer';
import { NetworkPrinterService } from './network-printer';

// Singleton instances (lazy)
let browserSvc: BrowserPrinterService | null = null;
let bluetoothSvc: BluetoothPrinterService | null = null;
let networkSvc: NetworkPrinterService | null = null;

/**
 * Get a PrinterService implementation by type.
 */
export function getPrinterService(type: PrinterType): PrinterService {
  switch (type) {
    case 'bluetooth':
      if (!bluetoothSvc) bluetoothSvc = new BluetoothPrinterService();
      return bluetoothSvc;
    case 'network':
      if (!networkSvc) networkSvc = new NetworkPrinterService();
      return networkSvc;
    case 'usb':
      // USB falls back to browser for now
      if (!browserSvc) browserSvc = new BrowserPrinterService();
      return browserSvc;
    case 'browser':
    default:
      if (!browserSvc) browserSvc = new BrowserPrinterService();
      return browserSvc;
  }
}

/**
 * Detect whether we're running inside a Capacitor native shell.
 */
export function isNativePlatform(): boolean {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { Capacitor } = require('@capacitor/core');
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Get the default printer service based on runtime environment.
 * Native → Bluetooth (most common thermal printer connection)
 * Browser → BrowserPrinterService
 */
export function getDefaultPrinterService(): PrinterService {
  return isNativePlatform()
    ? getPrinterService('bluetooth')
    : getPrinterService('browser');
}
