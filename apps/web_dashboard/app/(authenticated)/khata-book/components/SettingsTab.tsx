'use client';

import { useEffect, useState, useCallback } from 'react';

/* ---------- Types ---------- */

interface KhataSettings {
  defaultCreditLimit: number;
  overdueDays: number;
  autoRemind: boolean;
}

const STORAGE_KEY = 'khata_settings';

const defaultSettings: KhataSettings = {
  defaultCreditLimit: 5000,
  overdueDays: 7,
  autoRemind: false,
};

interface SettingsTabProps {
  outletId: string;
}

/* ---------- Component ---------- */

export default function SettingsTab({ outletId: _outletId }: SettingsTabProps) {
  const [settings, setSettings] = useState<KhataSettings>(defaultSettings);
  const [saving, setSaving] = useState(false);
  const [showSaved, setShowSaved] = useState(false);

  /* Load settings from localStorage on mount */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        // Validate each field type individually
        const loaded: KhataSettings = {
          defaultCreditLimit:
            typeof parsed.defaultCreditLimit === 'number' &&
            parsed.defaultCreditLimit >= 0
              ? parsed.defaultCreditLimit
              : defaultSettings.defaultCreditLimit,
          overdueDays:
            typeof parsed.overdueDays === 'number' && parsed.overdueDays >= 1
              ? parsed.overdueDays
              : defaultSettings.overdueDays,
          autoRemind:
            typeof parsed.autoRemind === 'boolean'
              ? parsed.autoRemind
              : defaultSettings.autoRemind,
        };
        setSettings(loaded);
      }
    } catch {
      // Invalid JSON in localStorage, keep defaults
    }
  }, []);

  /* Save handler */
  const handleSave = useCallback(() => {
    setSaving(true);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      setShowSaved(true);
      setTimeout(() => setShowSaved(false), 2000);
    } catch {
      // Storage full or unavailable - silently fail
    } finally {
      setSaving(false);
    }
  }, [settings]);

  /* Field updaters */
  function updateField<K extends keyof KhataSettings>(
    key: K,
    value: KhataSettings[K]
  ) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <div className="bg-slate-800/50 border border-white/5 rounded-xl overflow-hidden">
      <div className="p-4 border-b border-white/5">
        <h3 className="text-white font-semibold">Khata Settings</h3>
        <p className="text-slate-400 text-xs mt-1">
          Configure default values and automation preferences
        </p>
      </div>

      <div className="p-4 space-y-6 max-w-md">
        {/* Default Credit Limit */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">
            Default Credit Limit
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">
              &#8377;
            </span>
            <input
              type="number"
              min={0}
              value={settings.defaultCreditLimit}
              onChange={(e) =>
                updateField(
                  'defaultCreditLimit',
                  Math.max(0, parseInt(e.target.value) || 0)
                )
              }
              className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-4 py-2.5 text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
          <p className="text-slate-500 text-xs mt-1">
            Applied when setting a new customer credit limit
          </p>
        </div>

        {/* Overdue Threshold Days */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">
            Overdue Threshold Days
          </label>
          <input
            type="number"
            min={1}
            value={settings.overdueDays}
            onChange={(e) =>
              updateField(
                'overdueDays',
                Math.max(1, parseInt(e.target.value) || 1)
              )
            }
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          />
          <p className="text-slate-500 text-xs mt-1">
            Customers with borrows older than this are marked overdue
          </p>
        </div>

        {/* Auto-Remind Toggle */}
        <div className="flex items-center justify-between">
          <div>
            <label className="block text-sm font-medium text-white">
              Auto-Remind
            </label>
            <p className="text-slate-500 text-xs mt-0.5">
              Automatically send reminders based on schedules
            </p>
          </div>
          <button
            onClick={() => updateField('autoRemind', !settings.autoRemind)}
            className={`w-11 h-6 rounded-full transition-colors relative flex-shrink-0 ${
              settings.autoRemind ? 'bg-emerald-600' : 'bg-slate-600'
            }`}
          >
            <span
              className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform shadow ${
                settings.autoRemind ? 'left-[22px]' : 'left-0.5'
              }`}
            />
          </button>
        </div>

        {/* Save button + feedback */}
        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2.5 bg-indigo-600 text-white font-medium text-sm rounded-lg hover:bg-indigo-500 disabled:opacity-50 transition-colors"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
          {showSaved && (
            <span className="text-emerald-400 text-sm font-medium animate-pulse">
              Saved
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
