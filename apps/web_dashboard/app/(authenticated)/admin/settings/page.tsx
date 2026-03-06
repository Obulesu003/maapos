'use client';

import { useState, useEffect, useRef } from 'react';
import { getOutletSettings, updateOutletSettings, OutletSettings, getPaymentSettings, updatePaymentSettings, PaymentSettings } from '../../../lib/api';
import { invalidateOutletSettings } from '../../../lib/useOutletSettings';
import { supabase } from '../../../lib/supabaseClient';
import QRCode from 'react-qr-code';
import PrinterSettings from './components/PrinterSettings';

export default function SettingsPage() {
  const [settings, setSettings] = useState<OutletSettings>({
    id: '',
    name: 'Main Outlet',
    address: '123 Restaurant Street, City',
    phone: '9876543210',
    email: '',
    taxRate: 5,
    currency: 'INR',
    printerEnabled: true,
    kdsEnabled: true,
    aggregatorEnabled: false,
    timezone: 'Asia/Kolkata',
    serviceChargeRate: 0,
    gstNumber: '',
    fssaiNumber: '',
    logoUrl: '',
    orderFormat: '#{SEQ}',
    socialLinks: {},
    operatingHours: {},
    menuLinkUrl: '',
  });

  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'general' | 'pos' | 'integrations' | 'branding' | 'printers' | 'categories'>('general');

  // Branding tab state
  const [logoMode, setLogoMode] = useState<'upload' | 'url'>('upload');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [logoUrlInput, setLogoUrlInput] = useState('');
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isSavingBranding, setIsSavingBranding] = useState(false);
  const [menuLinkUrl, setMenuLinkUrl] = useState('');
  const orderFormatRef = useRef<HTMLInputElement>(null);

  // Payment settings state
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>({
    outlet_id: '',
    upi_enabled: true,
    upi_address: '',
    upi_merchant_name: '',
    razorpay_enabled: false,
    razorpay_key_id: '',
    night_start_hour: 22,
    night_end_hour: 6,
  });
  const [isSavingPayment, setIsSavingPayment] = useState(false);

  // Notification contacts state
  const [notifyContacts, setNotifyContacts] = useState<{ id: string; name: string; phone: string; is_active: boolean }[]>([]);

  // Categories tab state
  const [categories, setCategories] = useState<import('../../../lib/api').Category[]>([]);
  const [categoryNightPct, setCategoryNightPct] = useState<Record<string, string>>({});
  const [isSavingCategoryPct, setIsSavingCategoryPct] = useState<Record<string, boolean>>({});
  const [applyAllPct, setApplyAllPct] = useState('');
  const [categoryQtyDefaults, setCategoryQtyDefaults] = useState<Record<string, { guestMin: string; guestMax: string; posMin: string; posMax: string }>>({});
  const [isSavingCategoryQty, setIsSavingCategoryQty] = useState<Record<string, boolean>>({});
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [isSavingContact, setIsSavingContact] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  async function loadSettings() {
    const userStr = localStorage.getItem('maa_user');
    const user = userStr ? JSON.parse(userStr) : {};
    const outletId = user.outletId || 'default-outlet-id';

    try {
      const data = await getOutletSettings(outletId);
      if (data) {
        setSettings(data);
        setMenuLinkUrl(data.menuLinkUrl || '');
      }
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

    // Load notification contacts
    const { data: contacts } = await supabase
      .from('notification_contacts')
      .select('id, name, phone, is_active')
      .eq('outlet_id', outletId)
      .order('created_at', { ascending: true });
    setNotifyContacts(contacts || []);

    // Load all categories (including inactive) for admin
    try {
      const { data: cats } = await supabase
        .from('categories')
        .select('*')
        .order('sort_order', { ascending: true });
      const mapped = (cats || []).map((c: any) => ({
        id: c.id,
        name: c.name,
        icon: c.icon,
        isActive: c.is_active,
        sortOrder: c.sort_order,
        nightSurchargePct: parseFloat(c.night_surcharge_pct || '0'),
        defaultGuestMinQty: c.default_guest_min_qty || 1,
        defaultGuestMaxQty: c.default_guest_max_qty ?? null,
        defaultPosMinQty: c.default_pos_min_qty || 1,
        defaultPosMaxQty: c.default_pos_max_qty ?? null,
      }));
      setCategories(mapped);
      const initPct: Record<string, string> = {};
      const initQty: Record<string, { guestMin: string; guestMax: string; posMin: string; posMax: string }> = {};
      mapped.forEach((c: any) => {
        initPct[c.id] = (c.nightSurchargePct || 0).toString();
        initQty[c.id] = {
          guestMin: (c.defaultGuestMinQty || 1).toString(),
          guestMax: c.defaultGuestMaxQty?.toString() || '',
          posMin: (c.defaultPosMinQty || 1).toString(),
          posMax: c.defaultPosMaxQty?.toString() || '',
        };
      });
      setCategoryNightPct(initPct);
      setCategoryQtyDefaults(initQty);
    } catch (e) {
      console.error('Failed to load categories for settings', e);
    }
  }

  async function handleSave() {
    setIsSaving(true);
    const userStr = localStorage.getItem('maa_user');
    const user = userStr ? JSON.parse(userStr) : {};
    const outletId = user.outletId || 'default-outlet-id';

    try {
      await updateOutletSettings(outletId, settings);
      invalidateOutletSettings(outletId);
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

  async function handleAddContact() {
    const cleanPhone = newContactPhone.replace(/\D/g, '');
    if (!newContactName.trim() || cleanPhone.length < 10) {
      alert('Please enter a valid name and phone number (min 10 digits).');
      return;
    }
    setIsSavingContact(true);
    try {
      const userStr = localStorage.getItem('maa_user');
      const user = userStr ? JSON.parse(userStr) : {};
      const outletId = user.outletId || '';
      const { data, error } = await supabase
        .from('notification_contacts')
        .insert({ outlet_id: outletId, name: newContactName.trim(), phone: cleanPhone })
        .select('id, name, phone, is_active')
        .single();
      if (error) throw error;
      setNotifyContacts(prev => [...prev, data]);
      setNewContactName('');
      setNewContactPhone('');
    } catch (err) {
      console.error('Failed to add contact', err);
      alert('Failed to add contact. Please try again.');
    } finally {
      setIsSavingContact(false);
    }
  }

  async function handleToggleContact(id: string, current: boolean) {
    await supabase.from('notification_contacts').update({ is_active: !current }).eq('id', id);
    setNotifyContacts(prev => prev.map(c => c.id === id ? { ...c, is_active: !current } : c));
  }

  async function handleDeleteContact(id: string) {
    if (!confirm('Remove this contact?')) return;
    await supabase.from('notification_contacts').delete().eq('id', id);
    setNotifyContacts(prev => prev.filter(c => c.id !== id));
  }

  async function handleSaveAllCategoryNightPct() {
    const { updateCategory } = await import('../../../lib/api');
    const ids = Object.keys(categoryNightPct);
    const allSaving: Record<string, boolean> = {};
    ids.forEach(id => { allSaving[id] = true; });
    setIsSavingCategoryPct(allSaving);
    let failed = 0;
    await Promise.all(ids.map(async (categoryId) => {
      const pct = parseFloat(categoryNightPct[categoryId] || '0');
      if (isNaN(pct) || pct < 0 || pct > 100) { failed++; return; }
      try {
        await updateCategory(categoryId, { nightSurchargePct: pct });
        setCategories(prev => prev.map(c => c.id === categoryId ? { ...c, nightSurchargePct: pct } : c));
      } catch (err: any) {
        console.error('[saveAllNightPct] failed for', categoryId, err?.message);
        failed++;
      }
    }));
    setIsSavingCategoryPct({});
    if (failed > 0) alert(`${failed} categories failed to save. Check browser console for details.`);
    else alert('Night surcharge saved for all categories!');
  }

  async function handleSaveAllCategoryQty() {
    const { updateCategory } = await import('../../../lib/api');
    const ids = Object.keys(categoryQtyDefaults);
    const allSaving: Record<string, boolean> = {};
    ids.forEach(id => { allSaving[id] = true; });
    setIsSavingCategoryQty(allSaving);
    let failed = 0;
    await Promise.all(ids.map(async (categoryId) => {
      const d = categoryQtyDefaults[categoryId];
      if (!d) return;
      try {
        await updateCategory(categoryId, {
          defaultGuestMinQty: parseInt(d.guestMin) || 1,
          defaultGuestMaxQty: d.guestMax ? parseInt(d.guestMax) : null,
          defaultPosMinQty: parseInt(d.posMin) || 1,
          defaultPosMaxQty: d.posMax ? parseInt(d.posMax) : null,
        });
      } catch { failed++; }
    }));
    setIsSavingCategoryQty({});
    if (failed > 0) alert(`${failed} categories failed to save.`);
  }

  async function handleSaveCategoryNightPct(categoryId: string) {
    const pct = parseFloat(categoryNightPct[categoryId] || '0');
    if (isNaN(pct) || pct < 0 || pct > 100) {
      alert('Night surcharge must be between 0 and 100');
      return;
    }
    setIsSavingCategoryPct(prev => ({ ...prev, [categoryId]: true }));
    try {
      const { updateCategory } = await import('../../../lib/api');
      await updateCategory(categoryId, { nightSurchargePct: pct });
      setCategories(prev => prev.map(c =>
        c.id === categoryId ? { ...c, nightSurchargePct: pct } : c
      ));
    } catch (err) {
      console.error('Failed to save night surcharge', err);
      alert('Failed to save. Please try again.');
    } finally {
      setIsSavingCategoryPct(prev => ({ ...prev, [categoryId]: false }));
    }
  }

  const tabs = [
    { id: 'general' as const, label: 'General', icon: '⚙️' },
    { id: 'pos' as const, label: 'POS Settings', icon: '💳' },
    { id: 'integrations' as const, label: 'Integrations', icon: '🔌' },
    { id: 'branding' as const, label: 'Branding', icon: '🎨' },
    { id: 'printers' as const, label: 'Printers', icon: '🖨️' },
    { id: 'categories' as const, label: 'Categories', icon: '🗂️' },
  ];

  // === Branding helpers ===
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  function getOperatingHours() {
    const hours = settings.operatingHours || ({} as any);
    return DAYS.map(day => ({
      day,
      open: hours[day]?.open || '10:00',
      close: hours[day]?.close || '23:00',
      closed: hours[day]?.closed || false,
    }));
  }

  function setDayHours(day: string, field: 'open' | 'close' | 'closed', value: string | boolean) {
    const current = settings.operatingHours || ({} as any);
    const dayData = current[day] || { open: '10:00', close: '23:00', closed: false };
    setSettings({
      ...settings,
      operatingHours: {
        ...current,
        [day]: { ...dayData, [field]: value },
      },
    });
  }

  function getSocialLink(key: string) {
    return (settings.socialLinks as any)?.[key] || '';
  }

  function setSocialLink(key: string, value: string) {
    setSettings({
      ...settings,
      socialLinks: { ...(settings.socialLinks || {}), [key]: value },
    });
  }

  function insertOrderVariable(variable: string) {
    const input = orderFormatRef.current;
    if (!input) return;
    const start = input.selectionStart || 0;
    const end = input.selectionEnd || 0;
    const current = settings.orderFormat || '';
    const newVal = current.substring(0, start) + variable + current.substring(end);
    setSettings({ ...settings, orderFormat: newVal });
    // Restore cursor position after React re-render
    setTimeout(() => {
      input.focus();
      input.setSelectionRange(start + variable.length, start + variable.length);
    }, 0);
  }

  function getOrderFormatPreview() {
    const fmt = settings.orderFormat || '#{SEQ}';
    const prefix = (settings.name || 'OUT').substring(0, 3).toUpperCase();
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = String(now.getFullYear());
    return fmt
      .replace(/\{PREFIX\}/g, prefix)
      .replace(/\{DATE\}/g, `${dd}${mm}${yyyy.slice(2)}`)
      .replace(/\{YYYY\}/g, yyyy)
      .replace(/\{MM\}/g, mm)
      .replace(/\{DD\}/g, dd)
      .replace(/\{SEQ\}/g, '0001')
      .replace(/\{DAILY_SEQ\}/g, '001');
  }

  async function handleLogoUpload() {
    if (!logoFile) return;
    if (logoFile.size > 2 * 1024 * 1024) {
      alert('File too large. Max 2MB.');
      return;
    }
    setIsUploadingLogo(true);
    const userStr = localStorage.getItem('maa_user');
    const user = userStr ? JSON.parse(userStr) : {};
    const outletId = user.outletId || 'default-outlet-id';
    const ext = logoFile.name.split('.').pop() || 'png';
    const path = `${outletId}/logo.${ext}`;

    try {
      const { error: uploadError } = await supabase.storage
        .from('outlet-logos')
        .upload(path, logoFile, { upsert: true });
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('outlet-logos')
        .getPublicUrl(path);

      const publicUrl = urlData.publicUrl;
      setSettings({ ...settings, logoUrl: publicUrl });
      setLogoPreview(publicUrl);
      alert('Logo uploaded successfully!');
    } catch (e: any) {
      console.error(e);
      alert('Failed to upload logo: ' + (e.message || e));
    } finally {
      setIsUploadingLogo(false);
    }
  }

  function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ['image/png', 'image/jpeg'];
    if (!allowed.includes(file.type)) {
      alert('Only PNG and JPG files are allowed.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      alert('File too large. Max 2MB.');
      return;
    }
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  }

  function handleRemoveLogo() {
    setSettings({ ...settings, logoUrl: '' });
    setLogoPreview('');
    setLogoFile(null);
    setLogoUrlInput('');
  }

  function handleDownloadQR() {
    const svgEl = document.getElementById('branding-qr-code');
    if (!svgEl) return;
    const svgData = new XMLSerializer().serializeToString(svgEl);
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 256, 256);
      ctx.drawImage(img, 0, 0, 256, 256);
      const pngUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = 'menu-qr-code.png';
      a.click();
    };
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  }

  async function handleSaveBranding() {
    setIsSavingBranding(true);
    const userStr = localStorage.getItem('maa_user');
    const user = userStr ? JSON.parse(userStr) : {};
    const outletId = user.outletId || 'default-outlet-id';

    try {
      const saved = await updateOutletSettings(outletId, { ...settings, menuLinkUrl });
      invalidateOutletSettings(outletId);
      if (saved) {
        setSettings(saved);
        setMenuLinkUrl(saved.menuLinkUrl || '');
      }
      alert('Branding settings saved successfully!');
    } catch (e) {
      console.error('Branding save error:', e);
      alert('Failed to save branding settings: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setIsSavingBranding(false);
    }
  }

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

            {/* WhatsApp Notification Contacts */}
            <div className="border-t border-slate-800 pt-6">
              <h3 className="text-md font-bold text-white mb-1">WhatsApp Notifications</h3>
              <p className="text-sm text-slate-500 mb-4">Numbers notified when a guest places an order. Opens WhatsApp automatically.</p>

              {/* Existing contacts list */}
              <div className="space-y-2 mb-4">
                {notifyContacts.length === 0 && (
                  <p className="text-sm text-slate-500 italic">No contacts yet. Add one below.</p>
                )}
                {notifyContacts.map(contact => (
                  <div key={contact.id} className="flex items-center justify-between bg-slate-800 rounded-lg px-4 py-3">
                    <div>
                      <p className="text-white font-medium text-sm">{contact.name}</p>
                      <p className="text-slate-400 text-xs">+{contact.phone}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      {/* Active toggle */}
                      <button
                        onClick={() => handleToggleContact(contact.id, contact.is_active)}
                        className={`w-10 h-5 rounded-full transition-all ${contact.is_active ? 'bg-emerald-500' : 'bg-slate-600'}`}
                      >
                        <div className={`w-4 h-4 bg-white rounded-full transition-transform mx-0.5 ${contact.is_active ? 'translate-x-5' : 'translate-x-0'}`} />
                      </button>
                      {/* Delete */}
                      <button
                        onClick={() => handleDeleteContact(contact.id)}
                        className="text-slate-500 hover:text-rose-400 text-xs transition-colors"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add new contact form */}
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Name (e.g. Owner)"
                  value={newContactName}
                  onChange={e => setNewContactName(e.target.value)}
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <input
                  type="tel"
                  placeholder="Phone (with country code)"
                  value={newContactPhone}
                  onChange={e => setNewContactPhone(e.target.value)}
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  onClick={handleAddContact}
                  disabled={isSavingContact}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  {isSavingContact ? '...' : 'Add'}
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

              {/* Night Hours */}
              <div className="bg-slate-900/50 border border-white/5 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-semibold text-white">Night Hours</h3>
                <p className="text-xs text-slate-400">Hours during which night surcharge applies (0–23, 24h). e.g. Start 22, End 6 = 10 PM → 6 AM.</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Night Start (hour)</label>
                    <input
                      type="number" min="0" max="23"
                      value={paymentSettings.night_start_hour ?? 22}
                      onChange={e => setPaymentSettings({ ...paymentSettings, night_start_hour: parseInt(e.target.value) || 0 })}
                      className="w-full bg-slate-800 border border-white/10 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                      placeholder="22"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Night End (hour)</label>
                    <input
                      type="number" min="0" max="23"
                      value={paymentSettings.night_end_hour ?? 6}
                      onChange={e => setPaymentSettings({ ...paymentSettings, night_end_hour: parseInt(e.target.value) || 0 })}
                      className="w-full bg-slate-800 border border-white/10 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                      placeholder="6"
                    />
                  </div>
                </div>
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

        {activeTab === 'branding' && (
          <div className="space-y-8">
            {/* Section 1: Identity */}
            <div>
              <h2 className="text-lg font-bold text-white mb-4">Identity</h2>
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                </div>

                <div>
                  <label className="block text-sm text-slate-400 mb-1">Address</label>
                  <textarea
                    value={settings.address}
                    onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                    rows={2}
                  />
                </div>

                {/* Logo Upload */}
                <div className="bg-slate-800 rounded-lg p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-white font-medium">Outlet Logo</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setLogoMode('upload')}
                        className={`px-3 py-1 rounded text-sm font-medium transition-all ${logoMode === 'upload' ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-400 hover:bg-slate-600'}`}
                      >
                        Upload File
                      </button>
                      <button
                        onClick={() => setLogoMode('url')}
                        className={`px-3 py-1 rounded text-sm font-medium transition-all ${logoMode === 'url' ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-400 hover:bg-slate-600'}`}
                      >
                        URL Input
                      </button>
                    </div>
                  </div>

                  {logoMode === 'upload' && (
                    <div className="space-y-3">
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg"
                        onChange={handleLogoFileChange}
                        className="block w-full text-sm text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-indigo-600 file:text-white hover:file:bg-indigo-500 file:cursor-pointer"
                      />
                      <p className="text-xs text-slate-500">PNG or JPG. Max 2MB.</p>
                      {logoFile && (
                        <button
                          onClick={handleLogoUpload}
                          disabled={isUploadingLogo}
                          className="px-4 py-2 bg-indigo-600 rounded-lg text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-50"
                        >
                          {isUploadingLogo ? 'Uploading...' : 'Upload Logo'}
                        </button>
                      )}
                    </div>
                  )}

                  {logoMode === 'url' && (
                    <div className="space-y-3">
                      <input
                        type="url"
                        value={logoUrlInput}
                        onChange={(e) => {
                          setLogoUrlInput(e.target.value);
                          setLogoPreview(e.target.value);
                          setSettings({ ...settings, logoUrl: e.target.value });
                        }}
                        placeholder="https://example.com/logo.png"
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                    </div>
                  )}

                  {/* Logo Preview */}
                  {(logoPreview || settings.logoUrl) && (
                    <div className="flex items-center gap-4 pt-2 border-t border-slate-700">
                      <div className="w-20 h-20 bg-white rounded-lg flex items-center justify-center overflow-hidden">
                        <img
                          src={logoPreview || settings.logoUrl}
                          alt="Logo preview"
                          className="max-w-full max-h-full object-contain"
                          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                        />
                      </div>
                      <button
                        onClick={handleRemoveLogo}
                        className="px-3 py-1.5 bg-red-600/20 border border-red-600/40 rounded-lg text-red-400 text-sm hover:bg-red-600/30"
                      >
                        Remove Logo
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Section 2: Compliance */}
            <div className="border-t border-slate-800 pt-6">
              <h2 className="text-lg font-bold text-white mb-4">Compliance</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-slate-400 mb-1">GST Number</label>
                  <input
                    type="text"
                    value={(settings as any).gstNumber || ''}
                    onChange={(e) => setSettings({ ...settings, gstNumber: e.target.value } as any)}
                    placeholder="22AAAAA0000A1Z5"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">FSSAI License Number</label>
                  <input
                    type="text"
                    value={(settings as any).fssaiNumber || ''}
                    onChange={(e) => setSettings({ ...settings, fssaiNumber: e.target.value } as any)}
                    placeholder="12345678901234"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Order Format */}
            <div className="border-t border-slate-800 pt-6">
              <h2 className="text-lg font-bold text-white mb-4">Order Format</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Order Number Template</label>
                  <input
                    ref={orderFormatRef}
                    type="text"
                    value={(settings as any).orderFormat || '#{SEQ}'}
                    onChange={(e) => setSettings({ ...settings, orderFormat: e.target.value } as any)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white font-mono"
                    placeholder="#{SEQ}"
                  />
                </div>

                <div>
                  <p className="text-xs text-slate-500 mb-2">Click to insert variable at cursor:</p>
                  <div className="flex flex-wrap gap-2">
                    {['{PREFIX}', '{DATE}', '{YYYY}', '{MM}', '{DD}', '{SEQ}', '{DAILY_SEQ}'].map(v => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => insertOrderVariable(v)}
                        className="px-3 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-slate-300 hover:bg-slate-600 hover:text-white font-mono transition-all"
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-800 rounded-lg p-4">
                  <p className="text-xs text-slate-500 mb-1">Live Preview:</p>
                  <p className="text-white font-mono text-lg">{getOrderFormatPreview()}</p>
                  <div className="mt-2 text-xs text-slate-500 space-y-0.5">
                    <p><code className="text-slate-400">{'{PREFIX}'}</code> = first 3 chars of outlet name (uppercase)</p>
                    <p><code className="text-slate-400">{'{DATE}'}</code> = DDMMYY &middot; <code className="text-slate-400">{'{YYYY}'}</code> <code className="text-slate-400">{'{MM}'}</code> <code className="text-slate-400">{'{DD}'}</code> = date parts</p>
                    <p><code className="text-slate-400">{'{SEQ}'}</code> = global sequence &middot; <code className="text-slate-400">{'{DAILY_SEQ}'}</code> = daily reset sequence</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 4: Operating Hours */}
            <div className="border-t border-slate-800 pt-6">
              <h2 className="text-lg font-bold text-white mb-4">Operating Hours</h2>

              {/* 24/7 Toggle */}
              <div className="flex items-center justify-between bg-slate-800 rounded-lg p-3 mb-3">
                <div>
                  <span className="text-white font-medium text-sm">Open 24/7</span>
                  <p className="text-slate-500 text-xs mt-0.5">Override individual day schedules</p>
                </div>
                <button
                  onClick={() => setSettings({
                    ...settings,
                    operatingHours: { ...settings.operatingHours, alwaysOpen: !(settings.operatingHours as any)?.alwaysOpen },
                  })}
                  className={`w-11 h-6 rounded-full transition-colors relative flex-shrink-0 ${
                    (settings.operatingHours as any)?.alwaysOpen ? 'bg-emerald-600' : 'bg-slate-600'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform shadow ${
                      (settings.operatingHours as any)?.alwaysOpen ? 'left-[22px]' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>

              <div className="space-y-2">
                {getOperatingHours().map(({ day, open, close, closed }) => (
                  <div key={day} className={`flex items-center gap-4 bg-slate-800 rounded-lg p-3 ${(settings.operatingHours as any)?.alwaysOpen ? 'opacity-50' : ''}`}>
                    <span className="text-white font-medium w-28 text-sm">{day}</span>
                    {(settings.operatingHours as any)?.alwaysOpen ? (
                      <span className="text-emerald-400 text-xs font-medium">Open 24 Hours</span>
                    ) : (
                      <>
                        <button
                          onClick={() => setDayHours(day, 'closed', !closed)}
                          className={`px-3 py-1 rounded text-xs font-medium transition-all ${closed ? 'bg-red-600/20 text-red-400 border border-red-600/40' : 'bg-emerald-600/20 text-emerald-400 border border-emerald-600/40'}`}
                        >
                          {closed ? 'Closed' : 'Open'}
                        </button>
                        {!closed && (
                          <>
                            <input
                              type="time"
                              value={open}
                              onChange={(e) => setDayHours(day, 'open', e.target.value)}
                              className="bg-slate-900 border border-slate-700 rounded px-3 py-1 text-white text-sm"
                            />
                            <span className="text-slate-500 text-sm">to</span>
                            <input
                              type="time"
                              value={close}
                              onChange={(e) => setDayHours(day, 'close', e.target.value)}
                              className="bg-slate-900 border border-slate-700 rounded px-3 py-1 text-white text-sm"
                            />
                          </>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Section 5: Digital Presence */}
            <div className="border-t border-slate-800 pt-6">
              <h2 className="text-lg font-bold text-white mb-4">Digital Presence</h2>
              <div className="space-y-6">
                {/* Menu Link + QR */}
                <div className="bg-slate-800 rounded-lg p-5 space-y-4">
                  <div>
                    <label className="block text-sm text-slate-400 mb-1">Menu Link URL</label>
                    <input
                      type="url"
                      value={menuLinkUrl}
                      onChange={(e) => setMenuLinkUrl(e.target.value)}
                      placeholder="https://your-menu-link.com"
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>

                  {menuLinkUrl && (
                    <div className="pt-2 border-t border-slate-700">
                      <p className="text-xs text-slate-500 mb-2">Menu QR Code</p>
                      <div className="bg-white rounded-lg p-3 inline-block">
                        <QRCode
                          id="branding-qr-code"
                          value={menuLinkUrl}
                          size={160}
                        />
                      </div>
                      <div className="mt-2">
                        <button
                          onClick={handleDownloadQR}
                          className="px-4 py-2 bg-indigo-600 rounded-lg text-white text-sm font-medium hover:bg-indigo-500"
                        >
                          Download QR as PNG
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Social Media Links */}
                <div>
                  <h3 className="text-md font-medium text-white mb-3">Social Media Links</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/yourpage', icon: 'IG' },
                      { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/yourpage', icon: 'FB' },
                      { key: 'google', label: 'Google Maps', placeholder: 'https://maps.google.com/...', icon: 'G' },
                      { key: 'zomato', label: 'Zomato', placeholder: 'https://zomato.com/yourrestaurant', icon: 'Z' },
                      { key: 'swiggy', label: 'Swiggy', placeholder: 'https://swiggy.com/yourrestaurant', icon: 'S' },
                    ].map(({ key, label, placeholder, icon }) => (
                      <div key={key} className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-slate-700 flex items-center justify-center text-white text-xs font-bold shrink-0">
                          {icon}
                        </div>
                        <div className="flex-1">
                          <label className="block text-xs text-slate-500 mb-0.5">{label}</label>
                          <input
                            type="url"
                            value={getSocialLink(key)}
                            onChange={(e) => setSocialLink(key, e.target.value)}
                            placeholder={placeholder}
                            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Save Branding Button */}
            <div className="border-t border-slate-800 pt-6 flex justify-end">
              <button
                onClick={handleSaveBranding}
                disabled={isSavingBranding}
                className="px-6 py-3 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500 disabled:opacity-50"
              >
                {isSavingBranding ? 'Saving...' : 'Save Branding'}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'printers' && (
          <PrinterSettings settings={settings} />
        )}

        {activeTab === 'categories' && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold">Category Settings</h2>
            <p className="text-sm text-slate-400">
              Configure night surcharge % and default qty limits per category.
            </p>

            {/* Apply same % to all */}
            <div className="bg-slate-900/50 border border-white/5 rounded-xl p-4 flex items-center gap-3">
              <label className="text-sm text-slate-300 shrink-0">Apply same night surcharge to all:</label>
              <input
                type="number" min="0" max="100" step="0.5"
                value={applyAllPct}
                onChange={e => setApplyAllPct(e.target.value)}
                className="w-20 bg-slate-800 border border-white/10 rounded-lg p-2 text-sm text-center focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="0"
              />
              <span className="text-slate-400 text-sm">%</span>
              <button
                onClick={() => {
                  const pct = applyAllPct;
                  const updated: Record<string, string> = {};
                  categories.forEach(c => { updated[c.id] = pct; });
                  setCategoryNightPct(prev => ({ ...prev, ...updated }));
                }}
                className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium rounded-lg transition-all"
              >
                Apply to All
              </button>
            </div>

            <div className="space-y-3">
              {categories.map(cat => (
                <div key={cat.id} className="bg-slate-900/50 border border-white/5 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{cat.name}</p>
                      {!cat.isActive && <span className="text-xs text-slate-500">(inactive)</span>}
                    </div>
                  </div>
                  {/* Night Surcharge */}
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-400 shrink-0 w-28">Night Surcharge %</label>
                    <input
                      type="number" min="0" max="100" step="0.5"
                      value={categoryNightPct[cat.id] ?? '0'}
                      onChange={e => setCategoryNightPct(prev => ({ ...prev, [cat.id]: e.target.value }))}
                      className="w-20 bg-slate-800 border border-white/10 rounded-lg p-2 text-sm text-center focus:ring-2 focus:ring-indigo-500 outline-none"
                      placeholder="0"
                    />
                    <span className="text-slate-500 text-xs">%</span>
                  </div>
                  {/* Default Qty Limits */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs text-slate-400 block mb-1">Guest Min Qty</label>
                      <input type="number" min="1" value={categoryQtyDefaults[cat.id]?.guestMin ?? '1'}
                        onChange={e => setCategoryQtyDefaults(prev => ({ ...prev, [cat.id]: { ...prev[cat.id], guestMin: e.target.value } }))}
                        className="w-full bg-slate-800 border border-white/10 rounded-lg p-1.5 text-xs text-center focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="1" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 block mb-1">Guest Max Qty</label>
                      <input type="number" min="1" value={categoryQtyDefaults[cat.id]?.guestMax ?? ''}
                        onChange={e => setCategoryQtyDefaults(prev => ({ ...prev, [cat.id]: { ...prev[cat.id], guestMax: e.target.value } }))}
                        className="w-full bg-slate-800 border border-white/10 rounded-lg p-1.5 text-xs text-center focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="No limit" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 block mb-1">POS Min Qty</label>
                      <input type="number" min="1" value={categoryQtyDefaults[cat.id]?.posMin ?? '1'}
                        onChange={e => setCategoryQtyDefaults(prev => ({ ...prev, [cat.id]: { ...prev[cat.id], posMin: e.target.value } }))}
                        className="w-full bg-slate-800 border border-white/10 rounded-lg p-1.5 text-xs text-center focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="1" />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 block mb-1">POS Max Qty</label>
                      <input type="number" min="1" value={categoryQtyDefaults[cat.id]?.posMax ?? ''}
                        onChange={e => setCategoryQtyDefaults(prev => ({ ...prev, [cat.id]: { ...prev[cat.id], posMax: e.target.value } }))}
                        className="w-full bg-slate-800 border border-white/10 rounded-lg p-1.5 text-xs text-center focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="No limit" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={handleSaveAllCategoryNightPct}
                disabled={Object.values(isSavingCategoryPct).some(Boolean)}
                className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-all"
              >
                {Object.values(isSavingCategoryPct).some(Boolean) ? 'Saving...' : 'Save All Night %'}
              </button>
              <button
                onClick={handleSaveAllCategoryQty}
                disabled={Object.values(isSavingCategoryQty).some(Boolean)}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-all"
              >
                {Object.values(isSavingCategoryQty).some(Boolean) ? 'Saving...' : 'Save All Qty Defaults'}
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
