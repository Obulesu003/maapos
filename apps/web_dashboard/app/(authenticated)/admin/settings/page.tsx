'use client';

import { useState, useEffect } from 'react';
import { getOutletSettings, updateOutletSettings, OutletSettings, getPaymentSettings, updatePaymentSettings, PaymentSettings } from '../../../lib/api';
import QRCode from 'react-qr-code';

export default function SettingsPage() {
  const [settings, setSettings] = useState<OutletSettings>({
    id: '', // Added id as it is in the interface
    name: 'Main Outlet',
    address: '123 Restaurant Street, City',
    phone: '9876543210',
    email: '',
    taxRate: 5,
    currency: 'INR',
    printerEnabled: true,
    kdsEnabled: true,
    aggregatorEnabled: false,
    timezone: 'Asia/Kolkata', // Default
    serviceChargeRate: 0 // Default
  });

  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'general' | 'pos' | 'integrations'>('general');

  // Payment settings state
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>({
    outlet_id: '',
    upi_enabled: true,
    upi_address: '',
    upi_merchant_name: '',
    razorpay_enabled: false,
    razorpay_key_id: '',
  });
  const [isSavingPayment, setIsSavingPayment] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  async function loadSettings() {
    const userStr = localStorage.getItem('maa_user');
    const user = userStr ? JSON.parse(userStr) : {};
    const outletId = user.outletId || 'default-outlet-id';

    try {
      const data = await getOutletSettings(outletId);
      if (data) setSettings(data);
    } catch (e) {
      console.error('Failed to load settings', e);
    }

    // Load payment settings
    try {
      const ps = await getPaymentSettings(outletId);
      if (ps) setPaymentSettings(ps);
    } catch (e) {
      console.error('Failed to load payment settings', e);
    }
  }

  async function handleSave() {
    setIsSaving(true);
    const userStr = localStorage.getItem('maa_user');
    const user = userStr ? JSON.parse(userStr) : {};
    const outletId = user.outletId || 'default-outlet-id';

    try {
      await updateOutletSettings(outletId, settings);
      alert('Settings saved successfully!');
    } catch (e) {
      console.error(e);
      alert('Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  }

  /** Validate UPI address format: alphanumeric with . _ - and @ separator */
  const UPI_REGEX = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/;
  /** Merchant name: letters, numbers, spaces, basic punctuation only */
  const MERCHANT_NAME_REGEX = /^[a-zA-Z0-9\s._&-]+$/;

  async function handleSavePayment() {
    // Client-side validation
    if (paymentSettings.upi_enabled && paymentSettings.upi_address) {
      if (!UPI_REGEX.test(paymentSettings.upi_address)) {
        alert('Invalid UPI address format. Expected: yourname@bankcode');
        return;
      }
      if (paymentSettings.upi_address.length > 200) {
        alert('UPI address is too long (max 200 characters)');
        return;
      }
    }
    if (paymentSettings.upi_merchant_name) {
      if (!MERCHANT_NAME_REGEX.test(paymentSettings.upi_merchant_name)) {
        alert('Merchant name contains invalid characters. Only letters, numbers, spaces, and basic punctuation (._&-) are allowed.');
        return;
      }
      if (paymentSettings.upi_merchant_name.length > 200) {
        alert('Merchant name is too long (max 200 characters)');
        return;
      }
    }

    setIsSavingPayment(true);
    const userStr = localStorage.getItem('maa_user');
    const user = userStr ? JSON.parse(userStr) : {};
    const outletId = user.outletId || 'default-outlet-id';

    try {
      const saved = await updatePaymentSettings(outletId, paymentSettings);
      setPaymentSettings(saved);
      alert('Payment settings saved!');
    } catch (e) {
      console.error(e);
      alert('Failed to save payment settings');
    } finally {
      setIsSavingPayment(false);
    }
  }

  const tabs = [
    { id: 'general' as const, label: 'General', icon: '⚙️' },
    { id: 'pos' as const, label: 'POS Settings', icon: '💳' },
    { id: 'integrations' as const, label: 'Integrations', icon: '🔌' },
  ];

  return (
    <div className="p-6 min-h-screen bg-slate-950">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-white">Settings</h1>
        <p className="text-slate-400 mt-1">Configure outlet and system settings</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-slate-800 pb-4">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all ${activeTab === tab.id
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
              }`}
          >
            <span>{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Settings Content */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 p-6">
        {activeTab === 'general' && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-white mb-4">General Settings</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm text-slate-400 mb-1">Outlet Name</label>
                <input
                  type="text"
                  value={settings.name}
                  onChange={(e) => setSettings({ ...settings, name: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-400 mb-1">Phone</label>
                <input
                  type="tel"
                  value={settings.phone}
                  onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-400 mb-1">Email</label>
                <input
                  type="email"
                  value={settings.email}
                  onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm text-slate-400 mb-1">Address</label>
                <textarea
                  value={settings.address}
                  onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                  rows={2}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'pos' && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-white mb-4">POS Settings</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm text-slate-400 mb-1">Tax Rate (%)</label>
                <input
                  type="number"
                  value={settings.taxRate}
                  onChange={(e) => setSettings({ ...settings, taxRate: parseFloat(e.target.value) })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                  min="0"
                  max="100"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-400 mb-1">Currency</label>
                <select
                  value={settings.currency}
                  onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                </select>
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t border-slate-800">
              <h3 className="font-medium text-white">Features</h3>

              <div className="flex items-center justify-between p-4 bg-slate-800 rounded-lg">
                <div>
                  <p className="text-white font-medium">Printer Integration</p>
                  <p className="text-sm text-slate-500">Enable printing receipts and KOTs</p>
                </div>
                <button
                  onClick={() => setSettings({ ...settings, printerEnabled: !settings.printerEnabled })}
                  className={`w-12 h-6 rounded-full transition-all ${settings.printerEnabled ? 'bg-emerald-500' : 'bg-slate-600'
                    }`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full transition-transform ${settings.printerEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}></div>
                </button>
              </div>

              <div className="flex items-center justify-between p-4 bg-slate-800 rounded-lg">
                <div>
                  <p className="text-white font-medium">Kitchen Display System</p>
                  <p className="text-sm text-slate-500">Enable KDS for kitchen orders</p>
                </div>
                <button
                  onClick={() => setSettings({ ...settings, kdsEnabled: !settings.kdsEnabled })}
                  className={`w-12 h-6 rounded-full transition-all ${settings.kdsEnabled ? 'bg-emerald-500' : 'bg-slate-600'
                    }`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full transition-transform ${settings.kdsEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}></div>
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'integrations' && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-white mb-4">Integrations</h2>

            {/* Aggregator Integrations */}
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-slate-800 rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-orange-500 flex items-center justify-center text-white font-bold">
                    S
                  </div>
                  <div>
                    <p className="text-white font-medium">Swiggy</p>
                    <p className="text-sm text-slate-500">Connect to receive Swiggy orders</p>
                  </div>
                </div>
                <button className="px-4 py-2 bg-slate-700 rounded-lg text-white hover:bg-slate-600">
                  Connect
                </button>
              </div>

              <div className="flex items-center justify-between p-4 bg-slate-800 rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-red-500 flex items-center justify-center text-white font-bold">
                    Z
                  </div>
                  <div>
                    <p className="text-white font-medium">Zomato</p>
                    <p className="text-sm text-slate-500">Connect to receive Zomato orders</p>
                  </div>
                </div>
                <button className="px-4 py-2 bg-slate-700 rounded-lg text-white hover:bg-slate-600">
                  Connect
                </button>
              </div>
            </div>

            {/* Payment Configuration */}
            <div className="border-t border-slate-800 pt-6">
              <h3 className="text-md font-bold text-white mb-4">Payment Methods</h3>

              {/* UPI / QR Section */}
              <div className="bg-slate-800 rounded-lg p-5 space-y-4 mb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-white font-medium">UPI / QR Code Payments</p>
                    <p className="text-sm text-slate-500">Accept payments via UPI QR code</p>
                  </div>
                  <button
                    onClick={() => setPaymentSettings({ ...paymentSettings, upi_enabled: !paymentSettings.upi_enabled })}
                    className={`w-12 h-6 rounded-full transition-all ${paymentSettings.upi_enabled ? 'bg-emerald-500' : 'bg-slate-600'}`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full transition-transform ${paymentSettings.upi_enabled ? 'translate-x-6' : 'translate-x-1'}`}></div>
                  </button>
                </div>

                {paymentSettings.upi_enabled && (
                  <div className="space-y-3 pt-2 border-t border-slate-700">
                    <div>
                      <label className="block text-sm text-slate-400 mb-1">UPI Address (VPA)</label>
                      <input
                        type="text"
                        value={paymentSettings.upi_address}
                        onChange={(e) => setPaymentSettings({ ...paymentSettings, upi_address: e.target.value })}
                        placeholder="yourname@upi or merchant@bank"
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-slate-400 mb-1">Merchant Name</label>
                      <input
                        type="text"
                        value={paymentSettings.upi_merchant_name}
                        onChange={(e) => setPaymentSettings({ ...paymentSettings, upi_merchant_name: e.target.value })}
                        placeholder="Your Business Name"
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                    </div>

                    {/* Live QR Preview */}
                    {paymentSettings.upi_address && (
                      <div className="pt-2">
                        <p className="text-xs text-slate-500 mb-2">QR Preview (sample &#8377;100)</p>
                        <div className="bg-white rounded-lg p-3 inline-block">
                          <QRCode
                            value={`upi://pay?pa=${encodeURIComponent(paymentSettings.upi_address)}&pn=${encodeURIComponent(paymentSettings.upi_merchant_name || 'Merchant')}&am=100&cu=INR`}
                            size={120}
                          />
                        </div>
                        <p className="text-xs text-slate-500 mt-1 font-mono">{paymentSettings.upi_address}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Razorpay Section */}
              <div className="bg-slate-800 rounded-lg p-5 space-y-4 mb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-white font-medium">Razorpay (Card / Net Banking)</p>
                    <p className="text-sm text-slate-500">Accept card payments via Razorpay gateway</p>
                  </div>
                  <button
                    onClick={() => setPaymentSettings({ ...paymentSettings, razorpay_enabled: !paymentSettings.razorpay_enabled })}
                    className={`w-12 h-6 rounded-full transition-all ${paymentSettings.razorpay_enabled ? 'bg-emerald-500' : 'bg-slate-600'}`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full transition-transform ${paymentSettings.razorpay_enabled ? 'translate-x-6' : 'translate-x-1'}`}></div>
                  </button>
                </div>

                {paymentSettings.razorpay_enabled && (
                  <div className="space-y-3 pt-2 border-t border-slate-700">
                    <div>
                      <label className="block text-sm text-slate-400 mb-1">Razorpay Key ID</label>
                      <input
                        type="text"
                        value={paymentSettings.razorpay_key_id}
                        onChange={(e) => setPaymentSettings({ ...paymentSettings, razorpay_key_id: e.target.value })}
                        placeholder="rzp_live_xxxxxxxxxxxx"
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white font-mono text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                    </div>
                    <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
                      <p className="text-xs text-amber-400">
                        The Razorpay Key Secret must be set in the server environment variable <code className="bg-slate-900 px-1 rounded">RAZORPAY_KEY_SECRET</code>. It is never stored in the database for security.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Save Payment Settings Button */}
              <button
                onClick={handleSavePayment}
                disabled={isSavingPayment}
                className="px-6 py-2 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500 disabled:opacity-50"
              >
                {isSavingPayment ? 'Saving...' : 'Save Payment Settings'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Save Button */}
      <div className="mt-6 flex justify-end">
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="px-6 py-3 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500 disabled:opacity-50"
        >
          {isSaving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </div>
  );
}
