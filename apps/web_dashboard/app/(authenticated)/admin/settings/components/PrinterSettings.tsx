'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  getPrinterService,
  usePrinterStore,
  encodeReceipt,
  encodeKOT,
  isNativePlatform,
} from '../../../../lib/printer';
import type { Printer, PrinterType } from '../../../../lib/printer/printer-service';
import type { OutletSettings } from '../../../../lib/api';
import { updateOutletSettings } from '../../../../lib/api';
import { invalidateOutletSettings } from '../../../../lib/useOutletSettings';

interface PrinterSectionProps {
  role: 'receipt' | 'kot';
  label: string;
  selectedPrinter: Printer | null;
  onSelect: (printer: Printer | null) => void;
  onTestPrint: () => void;
  isTesting: boolean;
  settings: OutletSettings;
}

function PrinterSection({
  role,
  label,
  selectedPrinter,
  onSelect,
  onTestPrint,
  isTesting,
}: PrinterSectionProps) {
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveredPrinters, setDiscoveredPrinters] = useState<Printer[]>([]);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [showNetworkForm, setShowNetworkForm] = useState(false);
  const [networkHost, setNetworkHost] = useState('');
  const [networkPort, setNetworkPort] = useState('9100');
  const [connectionStatus, setConnectionStatus] = useState<'unknown' | 'connected' | 'disconnected'>('unknown');

  const native = isNativePlatform();

  // Check connection status for the selected printer
  useEffect(() => {
    if (!selectedPrinter) {
      setConnectionStatus('unknown');
      return;
    }
    try {
      const svc = getPrinterService(selectedPrinter.type as PrinterType);
      setConnectionStatus(svc.isConnected() ? 'connected' : 'disconnected');
    } catch {
      setConnectionStatus('disconnected');
    }
  }, [selectedPrinter]);

  async function handleDiscover() {
    setIsDiscovering(true);
    setDiscoveryError(null);
    setDiscoveredPrinters([]);

    try {
      // Discover from all available types
      const types: PrinterType[] = native
        ? ['bluetooth', 'network']
        : ['browser'];

      const allPrinters: Printer[] = [];
      for (const type of types) {
        try {
          const svc = getPrinterService(type);
          const found = await svc.discover();
          allPrinters.push(...found);
        } catch (err) {
          console.warn(`Discovery failed for ${type}:`, err);
        }
      }

      setDiscoveredPrinters(allPrinters);
      if (allPrinters.length === 0) {
        setDiscoveryError('No printers found. Make sure your printer is turned on and in range.');
      }
    } catch (err: any) {
      setDiscoveryError(err.message || 'Failed to discover printers');
    } finally {
      setIsDiscovering(false);
    }
  }

  function handleAddNetworkPrinter() {
    if (!networkHost.trim()) return;
    const port = parseInt(networkPort, 10) || 9100;
    const printer: Printer = {
      id: `network-${networkHost}:${port}`,
      name: `Network Printer (${networkHost}:${port})`,
      type: 'network',
      host: networkHost.trim(),
      port,
    };
    onSelect(printer);
    setShowNetworkForm(false);
    setNetworkHost('');
    setNetworkPort('9100');
  }

  function handleSelectPrinter(printer: Printer) {
    onSelect(printer);
    setDiscoveredPrinters([]);
  }

  function handleRemovePrinter() {
    if (selectedPrinter) {
      try {
        const svc = getPrinterService(selectedPrinter.type as PrinterType);
        svc.disconnect();
      } catch { /* ignore */ }
    }
    onSelect(null);
  }

  const statusColor =
    connectionStatus === 'connected'
      ? 'bg-emerald-500'
      : connectionStatus === 'disconnected'
        ? 'bg-red-500'
        : 'bg-slate-500';

  const statusLabel =
    connectionStatus === 'connected'
      ? 'Connected'
      : connectionStatus === 'disconnected'
        ? 'Disconnected'
        : 'Unknown';

  return (
    <div className="bg-slate-800 rounded-lg p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-white font-medium">{label}</h3>
          <p className="text-sm text-slate-500">
            {role === 'receipt' ? 'Prints customer receipts and bills' : 'Prints kitchen order tickets'}
          </p>
        </div>
      </div>

      {/* Currently selected printer */}
      {selectedPrinter ? (
        <div className="flex items-center justify-between bg-slate-900 rounded-lg p-3">
          <div className="flex items-center gap-3">
            <div className={`w-2.5 h-2.5 rounded-full ${statusColor}`} />
            <div>
              <p className="text-white text-sm font-medium">{selectedPrinter.name}</p>
              <p className="text-xs text-slate-500">
                {selectedPrinter.type === 'network'
                  ? `${selectedPrinter.host}:${selectedPrinter.port || 9100}`
                  : selectedPrinter.type === 'bluetooth'
                    ? selectedPrinter.address || 'Bluetooth'
                    : 'Browser Default'}
                {' '}&middot; {statusLabel}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={onTestPrint}
              disabled={isTesting}
              className="px-3 py-1.5 bg-indigo-600 rounded-lg text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-50"
            >
              {isTesting ? 'Printing...' : 'Test Print'}
            </button>
            <button
              onClick={handleRemovePrinter}
              className="px-3 py-1.5 bg-red-600/20 border border-red-600/40 rounded-lg text-red-400 text-sm hover:bg-red-600/30"
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-slate-900 rounded-lg p-4 text-center">
          <p className="text-slate-500 text-sm">No printer assigned</p>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={handleDiscover}
          disabled={isDiscovering}
          className="px-4 py-2 bg-slate-700 rounded-lg text-white text-sm font-medium hover:bg-slate-600 disabled:opacity-50"
        >
          {isDiscovering ? 'Scanning...' : 'Discover Printers'}
        </button>
        {native && (
          <button
            onClick={() => setShowNetworkForm(!showNetworkForm)}
            className="px-4 py-2 bg-slate-700 rounded-lg text-white text-sm font-medium hover:bg-slate-600"
          >
            Add Network Printer
          </button>
        )}
      </div>

      {/* Discovery error */}
      {discoveryError && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
          <p className="text-xs text-amber-400">{discoveryError}</p>
        </div>
      )}

      {/* Discovered printers list */}
      {discoveredPrinters.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-slate-500">Found {discoveredPrinters.length} printer(s):</p>
          {discoveredPrinters.map((printer) => (
            <button
              key={printer.id}
              onClick={() => handleSelectPrinter(printer)}
              className="w-full flex items-center justify-between bg-slate-900 hover:bg-slate-700 rounded-lg p-3 transition-colors"
            >
              <div className="text-left">
                <p className="text-white text-sm font-medium">{printer.name}</p>
                <p className="text-xs text-slate-500">
                  {printer.type}
                  {printer.address && ` - ${printer.address}`}
                  {printer.host && ` - ${printer.host}:${printer.port || 9100}`}
                </p>
              </div>
              <span className="text-indigo-400 text-sm">Select</span>
            </button>
          ))}
        </div>
      )}

      {/* Network printer form */}
      {showNetworkForm && (
        <div className="bg-slate-900 rounded-lg p-4 space-y-3">
          <p className="text-sm text-white font-medium">Add Network Printer</p>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs text-slate-500 mb-1">IP Address</label>
              <input
                type="text"
                value={networkHost}
                onChange={(e) => setNetworkHost(e.target.value)}
                placeholder="192.168.1.100"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Port</label>
              <input
                type="number"
                value={networkPort}
                onChange={(e) => setNetworkPort(e.target.value)}
                placeholder="9100"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleAddNetworkPrinter}
              disabled={!networkHost.trim()}
              className="px-4 py-2 bg-indigo-600 rounded-lg text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-50"
            >
              Add Printer
            </button>
            <button
              onClick={() => setShowNetworkForm(false)}
              className="px-4 py-2 bg-slate-700 rounded-lg text-white text-sm font-medium hover:bg-slate-600"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main PrinterSettings component
// ---------------------------------------------------------------------------

interface PrinterSettingsProps {
  settings: OutletSettings;
}

export default function PrinterSettings({ settings }: PrinterSettingsProps) {
  const {
    receiptPrinter,
    kotPrinter,
    setReceiptPrinter,
    setKotPrinter,
    loadFromConfig,
    toConfig,
  } = usePrinterStore();

  const [isSaving, setIsSaving] = useState(false);
  const [isTestingReceipt, setIsTestingReceipt] = useState(false);
  const [isTestingKot, setIsTestingKot] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Load printer config from settings on mount
  useEffect(() => {
    if (settings.printerConfig) {
      const config: { receipt?: Printer | null; kot?: Printer | null } = {};
      if (settings.printerConfig.receipt) {
        config.receipt = settings.printerConfig.receipt as unknown as Printer;
      }
      if (settings.printerConfig.kot) {
        config.kot = settings.printerConfig.kot as unknown as Printer;
      }
      loadFromConfig(config);
    }
  }, [settings.printerConfig, loadFromConfig]);

  const getOutletId = useCallback(() => {
    const userStr = localStorage.getItem('maa_user');
    const user = userStr ? JSON.parse(userStr) : {};
    return user.outletId || 'default-outlet-id';
  }, []);

  async function handleSave() {
    setIsSaving(true);
    setSaveMessage(null);
    const outletId = getOutletId();

    try {
      const config = toConfig();
      // Convert Printer objects to the serializable format for outlet settings
      const printerConfig: OutletSettings['printerConfig'] = {};
      if (config.receipt) {
        printerConfig.receipt = {
          id: config.receipt.id,
          type: config.receipt.type,
          name: config.receipt.name,
          address: config.receipt.address,
          host: config.receipt.host,
          port: config.receipt.port,
        };
      }
      if (config.kot) {
        printerConfig.kot = {
          id: config.kot.id,
          type: config.kot.type,
          name: config.kot.name,
          address: config.kot.address,
          host: config.kot.host,
          port: config.kot.port,
        };
      }

      await updateOutletSettings(outletId, { ...settings, printerConfig });
      invalidateOutletSettings(outletId);
      setSaveMessage({ type: 'success', text: 'Printer settings saved successfully!' });
    } catch (err: any) {
      console.error('Failed to save printer settings:', err);
      setSaveMessage({ type: 'error', text: 'Failed to save printer settings' });
    } finally {
      setIsSaving(false);
      setTimeout(() => setSaveMessage(null), 3000);
    }
  }

  async function handleTestReceipt() {
    if (!receiptPrinter) return;
    setIsTestingReceipt(true);
    try {
      const svc = getPrinterService(receiptPrinter.type as PrinterType);
      await svc.connect(receiptPrinter);

      const testData = {
        restaurantName: settings.name || 'Test Restaurant',
        address: settings.address || '123 Test Street',
        phone: settings.phone || '9876543210',
        orderNumber: 'TEST-001',
        date: new Date().toLocaleString(),
        type: 'Dine In' as const,
        items: [
          { name: 'Test Item 1', quantity: 2, price: 150, total: 300 },
          { name: 'Test Item 2', quantity: 1, price: 200, total: 200 },
        ],
        subtotal: 500,
        tax: 25,
        discount: 0,
        total: 525,
        paymentMethod: 'Cash',
        gstIn: settings.gstNumber || '',
        fssaiNumber: settings.fssaiNumber || '',
        menuLinkUrl: settings.menuLinkUrl || '',
      };

      const bytes = encodeReceipt(testData);
      await svc.print(bytes);
      setSaveMessage({ type: 'success', text: 'Test receipt printed!' });
    } catch (err: any) {
      console.error('Test print failed:', err);
      setSaveMessage({ type: 'error', text: `Test print failed: ${err.message || err}` });
    } finally {
      setIsTestingReceipt(false);
      setTimeout(() => setSaveMessage(null), 3000);
    }
  }

  async function handleTestKot() {
    if (!kotPrinter) return;
    setIsTestingKot(true);
    try {
      const svc = getPrinterService(kotPrinter.type as PrinterType);
      await svc.connect(kotPrinter);

      const testData = {
        restaurantName: settings.name || 'Test Restaurant',
        orderNumber: 'TEST-001',
        tableNumber: 'T1',
        createdAt: new Date().toISOString(),
        items: [
          { productName: 'Test Item 1', quantity: 2 },
          { productName: 'Test Item 2', quantity: 1, notes: 'Extra spicy' },
        ],
      };

      const bytes = encodeKOT(testData);
      await svc.print(bytes);
      setSaveMessage({ type: 'success', text: 'Test KOT printed!' });
    } catch (err: any) {
      console.error('Test KOT print failed:', err);
      setSaveMessage({ type: 'error', text: `Test KOT print failed: ${err.message || err}` });
    } finally {
      setIsTestingKot(false);
      setTimeout(() => setSaveMessage(null), 3000);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Printers</h2>
          <p className="text-sm text-slate-500 mt-1">
            Configure thermal printers for receipts and kitchen order tickets
          </p>
        </div>
        {!isNativePlatform() && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-1.5">
            <p className="text-xs text-amber-400">
              Browser mode — only &quot;Browser Default&quot; printer available.
              Use the Capacitor app for Bluetooth/Network printers.
            </p>
          </div>
        )}
      </div>

      {/* Status message */}
      {saveMessage && (
        <div
          className={`rounded-lg p-3 ${
            saveMessage.type === 'success'
              ? 'bg-emerald-500/10 border border-emerald-500/30'
              : 'bg-red-500/10 border border-red-500/30'
          }`}
        >
          <p
            className={`text-sm ${
              saveMessage.type === 'success' ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {saveMessage.text}
          </p>
        </div>
      )}

      {/* Receipt Printer */}
      <PrinterSection
        role="receipt"
        label="Receipt Printer"
        selectedPrinter={receiptPrinter}
        onSelect={setReceiptPrinter}
        onTestPrint={handleTestReceipt}
        isTesting={isTestingReceipt}
        settings={settings}
      />

      {/* KOT Printer */}
      <PrinterSection
        role="kot"
        label="KOT Printer"
        selectedPrinter={kotPrinter}
        onSelect={setKotPrinter}
        onTestPrint={handleTestKot}
        isTesting={isTestingKot}
        settings={settings}
      />

      {/* Save Button */}
      <div className="flex justify-end">
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="px-6 py-3 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500 disabled:opacity-50"
        >
          {isSaving ? 'Saving...' : 'Save Printer Settings'}
        </button>
      </div>
    </div>
  );
}
