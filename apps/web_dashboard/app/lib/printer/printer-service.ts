/**
 * PrinterService — Abstract interface for thermal printer communication.
 *
 * Implementations: BrowserPrinterService, BluetoothPrinterService, NetworkPrinterService
 */

export type PrinterType = 'bluetooth' | 'network' | 'usb' | 'browser';

export interface Printer {
  id: string;
  name: string;
  type: PrinterType;
  address?: string; // Bluetooth MAC or USB path
  host?: string;    // Network IP
  port?: number;    // Network port (default 9100)
}

export interface PrinterConfig {
  receipt?: Printer | null;
  kot?: Printer | null;
}

export interface PrinterService {
  /** Discover available printers of this type */
  discover(): Promise<Printer[]>;

  /** Connect to a specific printer */
  connect(printer: Printer): Promise<void>;

  /** Send raw ESC/POS bytes to the connected printer */
  print(data: Uint8Array): Promise<void>;

  /** Disconnect from the current printer */
  disconnect(): void;

  /** Whether a printer is currently connected */
  isConnected(): boolean;
}
