'use client';

import { useState, useEffect } from 'react';
import { getOutletSettings, updateOutletSettings, OutletSettings } from '../../../lib/api';


export default function SettingsPage() {
  const [settings, setSettings] = useState<OutletSettings>({
    id: '',
    outletId: '',
    businessName: 'Urban Feast',
    name: 'Urban Feast', // Deprecated
    address: '',
    phone: '',
    email: '',
    gstNumber: '',
    cin: '',
    tagline: '',
    logoUrl: '',
    taxRate: 5,
    serviceChargeRate: 0,
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    printerEnabled: true,
    kdsEnabled: true,
    aggregatorEnabled: false,
    // Enterprise Defaults
    fssaiNumber: '',
    showFssai: true,
    socialLinks: { instagram: '', facebook: '' },
    showSocialLinks: true,
    openingHours: 'Mon-Sun: 11am - 11pm',
    phoneNumber: '', 
    menuUrl: '',
    orderNumberPrefix: 'UFC-',
    orderNumberStoreId: '0108',
  });

  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'general' | 'receipt' | 'pos' | 'integrations'>('general');

  useEffect(() => {
    loadSettings();
  }, []);

  async function loadSettings() {
    const userStr = localStorage.getItem('maa_user');
    const user = userStr ? JSON.parse(userStr) : {};
    const outletId = user.outletId;

    if (!outletId) return;

    try {
      const data = await getOutletSettings(outletId);
      if (data) setSettings(data);
    } catch (e) {
      console.error('Failed to load settings', e);
    }
  }

  async function handleSave() {
    setIsSaving(true);
    const userStr = localStorage.getItem('maa_user');
    const user = userStr ? JSON.parse(userStr) : {};
    const outletId = user.outletId;

    if (!outletId) {
        alert('No Outlet ID found');
        setIsSaving(false);
        return;
    }

    try {
      await updateOutletSettings(outletId, settings);
      // alert('Settings saved successfully!'); 
      // Using simple alert as toast import might be missing/different in this file's context
       alert('Settings saved successfully!');
    } catch (e: any) {
      console.error('Save error:', e);
      alert(`Failed to save settings: ${e.message || JSON.stringify(e)}`);
    } finally {
      setIsSaving(false);
    }
  }

  const tabs = [
    { id: 'general' as const, label: 'General & Branding', icon: '⚙️' },
    { id: 'receipt' as const, label: 'Receipt & Branding', icon: '🧾' },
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
            <h2 className="text-lg font-bold text-white mb-4">Branding & details</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="block text-sm text-slate-400 mb-1">Logo URL</label>
                <input
                  type="text"
                  value={settings.logoUrl}
                  onChange={(e) => setSettings({ ...settings, logoUrl: e.target.value })}
                  placeholder="https://example.com/logo.png"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                />
                {settings.logoUrl && (
                    <div className="mt-2 w-16 h-16 relative rounded-full overflow-hidden border border-slate-700">
                        <img src={settings.logoUrl} alt="Logo Preview" className="w-full h-full object-cover" />
                    </div>
                )}
              </div>

              <div>
                <label className="block text-sm text-slate-400 mb-1">Business Name</label>
                <input
                  type="text"
                  value={settings.businessName}
                  onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-400 mb-1">Tagline</label>
                <input
                  type="text"
                  value={settings.tagline}
                  onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-400 mb-1">GST Number</label>
                <input
                  type="text"
                  value={settings.gstNumber}
                  onChange={(e) => setSettings({ ...settings, gstNumber: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-400 mb-1">FSSAI / CIN</label>
                <input
                  type="text"
                  value={settings.cin}
                  onChange={(e) => setSettings({ ...settings, cin: e.target.value })}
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

        {activeTab === 'receipt' && (
          <div className="space-y-6">
            <h2 className="text-lg font-bold text-white mb-4">Receipt Configuration</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Regulatory */}
              <div className="space-y-4 p-4 bg-slate-800/50 rounded-lg border border-slate-700">
                <h3 className="text-white font-medium flex items-center gap-2">📜 Regulatory</h3>
                <div>
                    <label className="block text-sm text-slate-400 mb-1">FSSAI Number</label>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={settings.fssaiNumber || ''}
                            onChange={(e) => setSettings({ ...settings, fssaiNumber: e.target.value })}
                            className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                            placeholder="Enter FSSAI License No."
                        />
                        <button
                            onClick={() => setSettings({ ...settings, showFssai: !settings.showFssai })}
                            className={`px-3 py-2 rounded-lg border ${settings.showFssai ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400' : 'bg-slate-700 border-slate-600 text-slate-400'}`}
                            title="Show on Receipt"
                        >
                            {settings.showFssai ? 'Visible' : 'Hidden'}
                        </button>
                    </div>
                </div>
              </div>

               {/* Contact */}
               <div className="space-y-4 p-4 bg-slate-800/50 rounded-lg border border-slate-700">
                <h3 className="text-white font-medium flex items-center gap-2">📞 Contact Info</h3>
                <div>
                   <label className="block text-sm text-slate-400 mb-1">Phone Number (Footer)</label>
                   <input
                       type="text"
                       value={settings.phoneNumber || ''}
                       onChange={(e) => setSettings({ ...settings, phoneNumber: e.target.value })}
                       className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                       placeholder="+91 98765 43210"
                   />
                </div>
                <div>
                   <label className="block text-sm text-slate-400 mb-1">Opening Hours</label>
                   <input
                       type="text"
                       value={settings.openingHours || ''}
                       onChange={(e) => setSettings({ ...settings, openingHours: e.target.value })}
                       className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                       placeholder="Mon-Sun: 11am - 11pm"
                   />
                </div>
              </div>

              {/* QR Code & Social */}
              <div className="space-y-4 p-4 bg-slate-800/50 rounded-lg border border-slate-700">
                <h3 className="text-white font-medium flex items-center gap-2">🔗 QR Code & Social</h3>
                <div>
                   <label className="block text-sm text-slate-400 mb-1">Menu URL (for QR Code)</label>
                   <input
                       type="text"
                       value={settings.menuUrl || ''}
                       onChange={(e) => setSettings({ ...settings, menuUrl: e.target.value })}
                       className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                       placeholder="https://urbanfeast.com/menu"
                   />
                </div>
                <div>
                    <div className="flex justify-between mb-1">
                        <label className="block text-sm text-slate-400">Social Handles</label>
                        <button
                            onClick={() => setSettings({ ...settings, showSocialLinks: !settings.showSocialLinks })}
                            className={`text-xs px-2 py-0.5 rounded ${settings.showSocialLinks ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-400'}`}
                        >
                            {settings.showSocialLinks ? 'Shown' : 'Hidden'}
                        </button>
                    </div>
                    <div className="space-y-2">
                        <input
                            type="text"
                            value={settings.socialLinks?.instagram || ''}
                            onChange={(e) => setSettings({ ...settings, socialLinks: { ...settings.socialLinks, instagram: e.target.value } })}
                            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white text-sm"
                            placeholder="Instagram @handle"
                        />
                        <input
                            type="text"
                            value={settings.socialLinks?.facebook || ''}
                            onChange={(e) => setSettings({ ...settings, socialLinks: { ...settings.socialLinks, facebook: e.target.value } })}
                            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white text-sm"
                            placeholder="Facebook Page"
                        />
                    </div>
                </div>
              </div>

              {/* Order Number Config */}
              <div className="space-y-4 p-4 bg-slate-800/50 rounded-lg border border-slate-700">
                <h3 className="text-white font-medium flex items-center gap-2">🔢 Order Number Format</h3>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm text-slate-400 mb-1">Prefix</label>
                        <input
                            type="text"
                            value={settings.orderNumberPrefix || ''}
                            onChange={(e) => setSettings({ ...settings, orderNumberPrefix: e.target.value })}
                            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                            placeholder="UFC-"
                        />
                    </div>
                    <div>
                        <label className="block text-sm text-slate-400 mb-1">Store ID</label>
                        <input
                            type="text"
                            value={settings.orderNumberStoreId || ''}
                            onChange={(e) => setSettings({ ...settings, orderNumberStoreId: e.target.value })}
                            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                            placeholder="0108"
                        />
                    </div>
                </div>
                <div className="p-3 bg-slate-900 rounded border border-slate-800 text-center">
                    <p className="text-xs text-slate-500 mb-1">PREVIEW</p>
                    <p className="font-mono text-emerald-400 font-bold">
                        {settings.orderNumberPrefix}022686{settings.orderNumberStoreId}
                    </p>
                </div>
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

              <div className="flex items-center justify-between p-4 bg-emerald-500/20 border border-emerald-500/50 rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-blue-500 flex items-center justify-center text-white font-bold">
                    P
                  </div>
                  <div>
                    <p className="text-white font-medium">Payment Gateway</p>
                    <p className="text-sm text-emerald-400">Connected ✓</p>
                  </div>
                </div>
                <button className="px-4 py-2 bg-red-600/20 text-red-400 rounded-lg hover:bg-red-600/30">
                  Disconnect
                </button>
              </div>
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
