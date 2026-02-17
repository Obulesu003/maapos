/**
 * BluetoothPrinterService — Stub for Capacitor Bluetooth printing.
 *
 * Actual Capacitor plugin integration is wired in Issue #83.
 * This stub defines the class shape so that the rest of the app can
 * compile and type-check against it today.
 */

import type { Printer, PrinterService } from './printer-service';

export class BluetoothPrinterService implements PrinterService {
  private connected = false;

  async discover(): Promise<Printer[]> {
    // TODO #83: Use Capacitor Bluetooth plugin to scan for printers
    console.warn('[BluetoothPrinterService] discover() not yet implemented — waiting for Issue #83');
    return [];
  }

  async connect(_printer: Printer): Promise<void> {
    // TODO #83: Connect via Capacitor Bluetooth plugin
    console.warn('[BluetoothPrinterService] connect() not yet implemented — waiting for Issue #83');
    this.connected = true;
  }

  async print(_data: Uint8Array): Promise<void> {
    if (!this.connected) throw new Error('Bluetooth printer not connected');
    // TODO #83: Send bytes via Capacitor Bluetooth plugin
    console.warn('[BluetoothPrinterService] print() not yet implemented — waiting for Issue #83');
  }

  disconnect(): void {
    this.connected = false;
  }

  isConnected(): boolean {
    return this.connected;
  }
}
