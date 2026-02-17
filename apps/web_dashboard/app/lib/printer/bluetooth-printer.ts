/**
 * BluetoothPrinterService — Capacitor Bluetooth thermal printer integration.
 *
 * Uses `capacitor-thermal-printer-bluetooth` to discover, connect, and print
 * raw ESC/POS bytes to Bluetooth thermal printers on Android and iOS.
 *
 * In the browser (non-native), all methods gracefully degrade with warnings.
 *
 * @see Issue #83
 */

import type { Printer, PrinterService } from './printer-service';

/* -------------------------------------------------------------------------- */
/*  Plugin types (declared here to avoid hard import at build time)            */
/* -------------------------------------------------------------------------- */

/** Shape of a discovered Bluetooth device from the plugin. */
interface BtDevice {
  name: string;
  address: string;
}

/** The subset of the plugin API we use. */
interface ThermalPrinterPlugin {
  startScan(): Promise<void>;
  stopScan(): Promise<void>;
  connect(opts: { address: string }): Promise<{ connectionId?: string }>;
  disconnect(opts: { address: string }): Promise<void>;
  /** Builder-style API — begin a print job. */
  begin(): ThermalPrinterBuilder;
  addListener(
    event: 'discoverDevices',
    cb: (data: { devices: BtDevice[] }) => void,
  ): Promise<{ remove: () => void }>;
}

interface ThermalPrinterBuilder {
  raw(data: number[]): ThermalPrinterBuilder;
  write(): Promise<void>;
}

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

/** Lazy-load the native plugin. Returns `null` when running in a browser. */
async function getNativePlugin(): Promise<ThermalPrinterPlugin | null> {
  try {
    // Dynamic import so Next.js SSR / browser builds don't explode.
    const { Capacitor } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform()) return null;

    const mod = await import('capacitor-thermal-printer-bluetooth');
    // The plugin is typically exported as `ThermalPrinter` or as default.
    const plugin: ThermalPrinterPlugin =
      (mod as Record<string, unknown>).ThermalPrinter as ThermalPrinterPlugin ??
      (mod as Record<string, unknown>).default as ThermalPrinterPlugin ??
      mod as unknown as ThermalPrinterPlugin;
    return plugin;
  } catch {
    return null;
  }
}

const SCAN_TIMEOUT_MS = 8_000;

/* -------------------------------------------------------------------------- */
/*  Service                                                                   */
/* -------------------------------------------------------------------------- */

export class BluetoothPrinterService implements PrinterService {
  /** Whether we are currently connected to a printer. */
  private connected = false;

  /** The address (MAC / UUID) of the connected printer. */
  private connectedAddress: string | null = null;

  /** Cached plugin reference after first successful load. */
  private plugin: ThermalPrinterPlugin | null | undefined = undefined;

  /* ---------------------------------------------------------------------- */
  /*  Internal helpers                                                      */
  /* ---------------------------------------------------------------------- */

  /**
   * Get the native plugin, caching the result after the first call.
   * Returns `null` when running in a browser or when the plugin is missing.
   */
  private async getPlugin(): Promise<ThermalPrinterPlugin | null> {
    if (this.plugin !== undefined) return this.plugin;
    this.plugin = await getNativePlugin();
    if (!this.plugin) {
      console.warn(
        '[BluetoothPrinterService] Native Bluetooth plugin not available — ' +
        'running in browser mode. Bluetooth printing is disabled.',
      );
    }
    return this.plugin;
  }

  /* ---------------------------------------------------------------------- */
  /*  PrinterService implementation                                         */
  /* ---------------------------------------------------------------------- */

  /**
   * Scan for nearby Bluetooth thermal printers.
   *
   * On native, uses the Capacitor plugin's `startScan()` + `discoverDevices`
   * listener. Falls back to an empty list in the browser.
   */
  async discover(): Promise<Printer[]> {
    const plugin = await this.getPlugin();
    if (!plugin) {
      console.warn(
        '[BluetoothPrinterService] discover() skipped — no native plugin.',
      );
      return [];
    }

    return new Promise<Printer[]>(async (resolve) => {
      let devices: Printer[] = [];
      let listenerHandle: { remove: () => void } | null = null;

      try {
        // Register listener before starting scan
        listenerHandle = await plugin.addListener(
          'discoverDevices',
          (data: { devices: BtDevice[] }) => {
            devices = (data.devices ?? []).map((d) => ({
              id: d.address,
              name: d.name || `Printer (${d.address})`,
              type: 'bluetooth' as const,
              address: d.address,
            }));
          },
        );

        await plugin.startScan();

        // Wait for scan results, then stop
        setTimeout(async () => {
          try {
            await plugin.stopScan();
          } catch { /* scan may have already stopped */ }
          listenerHandle?.remove();
          resolve(devices);
        }, SCAN_TIMEOUT_MS);
      } catch (err) {
        console.error('[BluetoothPrinterService] discover() error:', err);
        listenerHandle?.remove();
        resolve([]);
      }
    });
  }

  /**
   * Connect to a specific Bluetooth printer by its address.
   *
   * The `printer.address` field must contain the Bluetooth MAC address
   * (Android) or peripheral UUID (iOS).
   */
  async connect(printer: Printer): Promise<void> {
    const plugin = await this.getPlugin();
    if (!plugin) {
      console.warn(
        '[BluetoothPrinterService] connect() skipped — no native plugin.',
      );
      return;
    }

    const address = printer.address ?? printer.id;
    if (!address) {
      throw new Error('Printer address is required for Bluetooth connection');
    }

    try {
      await plugin.connect({ address });
      this.connected = true;
      this.connectedAddress = address;
    } catch (err) {
      this.connected = false;
      this.connectedAddress = null;
      throw new Error(
        `Failed to connect to Bluetooth printer "${printer.name}": ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  /**
   * Send raw ESC/POS bytes to the connected Bluetooth printer.
   *
   * @param data - Pre-encoded ESC/POS command bytes (from `escpos-encoder.ts`).
   */
  async print(data: Uint8Array): Promise<void> {
    if (!this.connected) {
      throw new Error('Bluetooth printer not connected');
    }

    const plugin = await this.getPlugin();
    if (!plugin) {
      console.warn(
        '[BluetoothPrinterService] print() skipped — no native plugin.',
      );
      return;
    }

    try {
      // Convert Uint8Array to number[] for the plugin's raw() method
      const rawBytes = Array.from(data);
      await plugin.begin().raw(rawBytes).write();
    } catch (err) {
      // If the write fails, the printer may have disconnected
      const message = err instanceof Error ? err.message : String(err);
      if (
        message.toLowerCase().includes('disconnect') ||
        message.toLowerCase().includes('not connected') ||
        message.toLowerCase().includes('socket')
      ) {
        this.connected = false;
        this.connectedAddress = null;
      }
      throw new Error(
        `Bluetooth print failed: ${message}. ` +
        'Check that the printer is powered on and in range.',
      );
    }
  }

  /**
   * Disconnect from the currently connected Bluetooth printer.
   */
  disconnect(): void {
    if (this.connectedAddress && this.plugin) {
      // Fire-and-forget the native disconnect
      this.plugin
        .disconnect({ address: this.connectedAddress })
        .catch((err: unknown) => {
          console.warn(
            '[BluetoothPrinterService] disconnect() warning:',
            err,
          );
        });
    }
    this.connected = false;
    this.connectedAddress = null;
  }

  /**
   * Whether a Bluetooth printer is currently connected.
   */
  isConnected(): boolean {
    return this.connected;
  }
}
