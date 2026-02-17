/**
 * NetworkPrinterService — Stub for TCP socket printing to WiFi thermal printers.
 *
 * Actual Capacitor TCP socket plugin integration is wired in Issue #87.
 * This stub defines the class shape so that the rest of the app can
 * compile and type-check against it today.
 */

import type { Printer, PrinterService } from './printer-service';

export class NetworkPrinterService implements PrinterService {
  private connected = false;

  async discover(): Promise<Printer[]> {
    // TODO #87: Use mDNS/network scan to find printers on port 9100
    console.warn('[NetworkPrinterService] discover() not yet implemented — waiting for Issue #87');
    return [];
  }

  async connect(_printer: Printer): Promise<void> {
    // TODO #87: Open TCP socket to printer.host:printer.port via Capacitor plugin
    console.warn('[NetworkPrinterService] connect() not yet implemented — waiting for Issue #87');
    this.connected = true;
  }

  async print(_data: Uint8Array): Promise<void> {
    if (!this.connected) throw new Error('Network printer not connected');
    // TODO #87: Send bytes over TCP socket
    console.warn('[NetworkPrinterService] print() not yet implemented — waiting for Issue #87');
  }

  disconnect(): void {
    this.connected = false;
  }

  isConnected(): boolean {
    return this.connected;
  }
}
