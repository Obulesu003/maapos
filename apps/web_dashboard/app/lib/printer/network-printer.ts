/**
 * NetworkPrinterService — TCP socket printing to WiFi thermal printers.
 *
 * Uses the `capacitor-tcp-socket` Capacitor plugin to open a raw TCP
 * connection to a network thermal printer (typically on port 9100) and
 * send ESC/POS command bytes directly.
 *
 * On native (Android/iOS) the plugin provides real TCP sockets.
 * In a browser environment the plugin is unavailable, so all methods
 * log a warning and degrade gracefully.
 *
 * @see https://github.com/gee1k/capacitor-tcp-socket
 */

import type { Printer, PrinterService } from './printer-service';

/** Default port for raw ESC/POS printing over TCP */
const DEFAULT_PORT = 9100;

/** Connection timeout in milliseconds */
const CONNECT_TIMEOUT_MS = 5_000;

/**
 * Dynamically load the TcpSocket plugin.
 * Returns null when running in a browser where the native plugin is absent.
 */
async function getTcpPlugin(): Promise<typeof import('capacitor-tcp-socket') | null> {
  try {
    const mod = await import('capacitor-tcp-socket');
    return mod;
  } catch {
    return null;
  }
}

/**
 * Convert a Uint8Array to a Base64 string.
 * Works in both browser and Node/Capacitor runtimes.
 */
function uint8ToBase64(bytes: Uint8Array): string {
  // Node-style Buffer (available in Capacitor runtime)
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  // Browser fallback
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export class NetworkPrinterService implements PrinterService {
  /** Whether we currently have an open TCP connection */
  private connected = false;

  /** The client ID returned by TcpSocket.connect() for the active session */
  private clientId: string | null = null;

  /** The printer we are currently connected to (for reconnect / logging) */
  private currentPrinter: Printer | null = null;

  // ---------------------------------------------------------------------------
  // PrinterService interface
  // ---------------------------------------------------------------------------

  /**
   * Discover network printers.
   *
   * Reliable automatic discovery of network printers (via mDNS / SNMP) is
   * complex and platform-specific. For now we return an empty list — the UI
   * allows users to enter an IP address and port manually.
   */
  async discover(): Promise<Printer[]> {
    // Network printer discovery is intentionally not implemented.
    // Users enter the printer IP:port manually in the settings UI.
    return [];
  }

  /**
   * Open a TCP socket to `printer.host:printer.port` (default 9100).
   *
   * Throws if the plugin is unavailable (browser), the host is missing, or
   * the connection cannot be established within {@link CONNECT_TIMEOUT_MS}.
   */
  async connect(printer: Printer): Promise<void> {
    // Validate host
    const host = printer.host;
    if (!host) {
      throw new Error(
        '[NetworkPrinterService] Cannot connect — printer.host is not set. ' +
          'Please provide the printer IP address.',
      );
    }
    const port = printer.port ?? DEFAULT_PORT;

    // Load the native plugin
    const tcp = await getTcpPlugin();
    if (!tcp) {
      console.warn(
        '[NetworkPrinterService] capacitor-tcp-socket plugin is not available. ' +
          'Network printing requires a native Capacitor build (Android/iOS).',
      );
      throw new Error(
        'Network printing is only available on native platforms (Android/iOS). ' +
          'The TCP socket plugin is not loaded in the browser.',
      );
    }

    // Disconnect any existing session first
    if (this.connected && this.clientId) {
      try {
        await tcp.TcpSocket.disconnect({ client: this.clientId });
      } catch {
        // Ignore errors when tearing down a stale connection
      }
      this.connected = false;
      this.clientId = null;
    }

    // Open the TCP connection with a timeout
    try {
      const result = await Promise.race([
        tcp.TcpSocket.connect({ ipAddress: host, port }),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error(`Connection to ${host}:${port} timed out after ${CONNECT_TIMEOUT_MS}ms`)),
            CONNECT_TIMEOUT_MS,
          ),
        ),
      ]);

      // The plugin returns an object with a `client` identifier
      this.clientId = (result as { client: string }).client ?? null;
      this.connected = true;
      this.currentPrinter = printer;

      console.log(`[NetworkPrinterService] Connected to ${host}:${port} (client=${this.clientId})`);
    } catch (err) {
      this.connected = false;
      this.clientId = null;
      this.currentPrinter = null;
      const message = err instanceof Error ? err.message : String(err);
      throw new Error(`[NetworkPrinterService] Failed to connect to ${host}:${port} — ${message}`);
    }
  }

  /**
   * Send raw ESC/POS bytes to the connected printer over TCP.
   *
   * The data is Base64-encoded before transmission because the Capacitor
   * plugin bridge cannot transfer raw binary.
   */
  async print(data: Uint8Array): Promise<void> {
    if (!this.connected || !this.clientId) {
      throw new Error(
        '[NetworkPrinterService] Not connected to any printer. Call connect() first.',
      );
    }

    const tcp = await getTcpPlugin();
    if (!tcp) {
      throw new Error('[NetworkPrinterService] TCP socket plugin unavailable.');
    }

    try {
      // Send the ESC/POS payload as Base64
      const base64Data = uint8ToBase64(data);
      await tcp.TcpSocket.send({
        client: this.clientId,
        data: base64Data,
        encoding: 1, // DataEncoding.BASE64
      });

      console.log(
        `[NetworkPrinterService] Sent ${data.byteLength} bytes to printer ` +
          `(client=${this.clientId})`,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);

      // If the send fails, the connection is likely broken
      this.connected = false;
      this.clientId = null;

      throw new Error(`[NetworkPrinterService] Failed to send data — ${message}`);
    }
  }

  /**
   * Close the TCP socket and release resources.
   */
  disconnect(): void {
    if (this.clientId) {
      // Fire-and-forget the async disconnect — the interface requires sync
      getTcpPlugin()
        .then((tcp) => {
          if (tcp && this.clientId) {
            return tcp.TcpSocket.disconnect({ client: this.clientId });
          }
        })
        .catch((err) => {
          console.warn('[NetworkPrinterService] Error during disconnect:', err);
        });
    }

    this.connected = false;
    this.clientId = null;
    this.currentPrinter = null;
  }

  /**
   * Whether we currently have an active TCP connection to a printer.
   */
  isConnected(): boolean {
    return this.connected;
  }
}
