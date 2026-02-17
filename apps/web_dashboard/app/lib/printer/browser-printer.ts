/**
 * BrowserPrinterService — Wraps the existing HTML iframe-print path.
 *
 * In a browser, we don't send ESC/POS bytes — we render HTML and use
 * the browser's native print dialog. The `print(data)` method is a
 * convenience wrapper; callers should prefer `printHtml()` when in browser.
 */

import type { Printer, PrinterService } from './printer-service';
import { generateReceiptHtml, type ReceiptData } from '../print-service';

const BROWSER_PRINTER: Printer = {
  id: 'browser',
  name: 'Browser Print Dialog',
  type: 'browser',
};

export class BrowserPrinterService implements PrinterService {
  private connected = true; // Browser is always "connected"

  async discover(): Promise<Printer[]> {
    return [BROWSER_PRINTER];
  }

  async connect(_printer: Printer): Promise<void> {
    this.connected = true;
  }

  /**
   * ESC/POS bytes are ignored in browser mode.
   * This triggers a blank browser print. Use `printHtml()` instead.
   */
  async print(_data: Uint8Array): Promise<void> {
    window.print();
  }

  /**
   * Print HTML receipt via hidden iframe (existing print-service pattern).
   */
  async printHtml(data: ReceiptData): Promise<void> {
    const html = generateReceiptHtml(data);
    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    document.body.appendChild(iframe);

    if (iframe.contentWindow) {
      iframe.contentWindow.document.open();
      iframe.contentWindow.document.write(html);
      iframe.contentWindow.document.close();

      await new Promise<void>((resolve) => {
        setTimeout(() => {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          setTimeout(() => {
            document.body.removeChild(iframe);
            resolve();
          }, 1000);
        }, 500);
      });
    }
  }

  disconnect(): void {
    // no-op
  }

  isConnected(): boolean {
    return this.connected;
  }
}
