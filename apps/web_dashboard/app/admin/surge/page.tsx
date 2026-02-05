'use client';

import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { getCategories } from '../../lib/api';

interface SurgeConfig {
    id?: string;
    isEnabled: boolean;
    surgePercentage: number;
    startHour: number;
    endHour: number;
    excludedCategories: string[];
}

interface Category {
    id: string;
    name: string;
}

export default function SurgeManagementPage() {
    const [config, setConfig] = useState<SurgeConfig>({
        isEnabled: true,
        surgePercentage: 20,
        startHour: 0,
        endHour: 6,
        excludedCategories: []
    });
    const [categories, setCategories] = useState<Category[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    useEffect(() => {
        loadData();
    }, []);

    async function loadData() {
        try {
            setIsLoading(true);

            // Load categories
            const cats = await getCategories();
            setCategories(cats.map((c: any) => ({ id: c.id, name: c.name })));

            // Load surge config from database
            const { data, error } = await supabase
                .from('surge_config')
                .select('*')
                .single();

            if (data) {
                setConfig({
                    id: data.id,
                    isEnabled: data.is_enabled,
                    surgePercentage: data.surge_percentage,
                    startHour: data.start_hour,
                    endHour: data.end_hour,
                    excludedCategories: data.excluded_categories || []
                });
            }
        } catch (e) {
            console.error('Failed to load surge config:', e);
        } finally {
            setIsLoading(false);
        }
    }

    async function saveConfig() {
        setIsSaving(true);
        setMessage(null);
        try {
            const payload = {
                is_enabled: config.isEnabled,
                surge_percentage: config.surgePercentage,
                start_hour: config.startHour,
                end_hour: config.endHour,
                excluded_categories: config.excludedCategories,
                updated_at: new Date().toISOString()
            };

            if (config.id) {
                // Update existing
                const { error } = await supabase
                    .from('surge_config')
                    .update(payload)
                    .eq('id', config.id);
                if (error) throw error;
            } else {
                // Insert new
                const { error } = await supabase
                    .from('surge_config')
                    .insert(payload);
                if (error) throw error;
            }

            setMessage({ type: 'success', text: 'Surge settings saved successfully!' });
        } catch (e: any) {
            console.error('Failed to save surge config:', e);
            setMessage({ type: 'error', text: e.message || 'Failed to save settings' });
        } finally {
            setIsSaving(false);
        }
    }

    function toggleCategory(categoryId: string) {
        const excluded = [...config.excludedCategories];
        const index = excluded.indexOf(categoryId);
        if (index > -1) {
            excluded.splice(index, 1);
        } else {
            excluded.push(categoryId);
        }
        setConfig({ ...config, excludedCategories: excluded });
    }

    const hours = Array.from({ length: 24 }, (_, i) => i);

    if (isLoading) {
        return (
            <div className="min-h-screen bg-slate-900 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-900 p-6">
            <div className="max-w-3xl mx-auto">
                {/* Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                        <span className="text-4xl">🌙</span>
                        Surge Pricing Management
                    </h1>
                    <p className="text-slate-400 mt-2">Configure night surge pricing for your menu items</p>
                </div>

                {/* Message */}
                {message && (
                    <div className={`mb-6 p-4 rounded-xl border ${message.type === 'success'
                            ? 'bg-green-500/10 border-green-500/30 text-green-400'
                            : 'bg-red-500/10 border-red-500/30 text-red-400'
                        }`}>
                        {message.text}
                    </div>
                )}

                {/* Main Toggle */}
                <div className="bg-slate-800 rounded-2xl p-6 mb-6 border border-slate-700">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-xl font-bold text-white">Enable Surge Pricing</h2>
                            <p className="text-slate-400 text-sm mt-1">When enabled, selected items will have surge pricing during night hours</p>
                        </div>
                        <button
                            onClick={() => setConfig({ ...config, isEnabled: !config.isEnabled })}
                            className={`relative w-14 h-8 rounded-full transition-colors ${config.isEnabled ? 'bg-indigo-600' : 'bg-slate-600'
                                }`}
                        >
                            <span className={`absolute top-1 left-1 w-6 h-6 bg-white rounded-full transition-transform ${config.isEnabled ? 'translate-x-6' : 'translate-x-0'
                                }`} />
                        </button>
                    </div>
                </div>

                {/* Surge Settings */}
                <div className={`bg-slate-800 rounded-2xl p-6 mb-6 border border-slate-700 ${!config.isEnabled && 'opacity-50 pointer-events-none'}`}>
                    <h2 className="text-xl font-bold text-white mb-6">Surge Settings</h2>

                    {/* Percentage */}
                    <div className="mb-6">
                        <label className="block text-sm text-slate-400 mb-2">Surge Percentage</label>
                        <div className="flex items-center gap-4">
                            <input
                                type="range"
                                min="5"
                                max="100"
                                step="5"
                                value={config.surgePercentage}
                                onChange={(e) => setConfig({ ...config, surgePercentage: parseInt(e.target.value) })}
                                className="flex-1 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                            />
                            <div className="w-20 text-center">
                                <span className="text-2xl font-bold text-indigo-400">{config.surgePercentage}%</span>
                            </div>
                        </div>
                    </div>

                    {/* Time Range */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm text-slate-400 mb-2">Start Hour</label>
                            <select
                                value={config.startHour}
                                onChange={(e) => setConfig({ ...config, startHour: parseInt(e.target.value) })}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white"
                            >
                                {hours.map(h => (
                                    <option key={h} value={h}>
                                        {h === 0 ? '12:00 AM' : h === 12 ? '12:00 PM' : h < 12 ? `${h}:00 AM` : `${h - 12}:00 PM`}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm text-slate-400 mb-2">End Hour</label>
                            <select
                                value={config.endHour}
                                onChange={(e) => setConfig({ ...config, endHour: parseInt(e.target.value) })}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white"
                            >
                                {hours.map(h => (
                                    <option key={h} value={h}>
                                        {h === 0 ? '12:00 AM' : h === 12 ? '12:00 PM' : h < 12 ? `${h}:00 AM` : `${h - 12}:00 PM`}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="mt-4 p-3 bg-slate-900/50 rounded-lg">
                        <p className="text-slate-400 text-sm">
                            ⏰ Surge pricing will apply from <span className="text-white font-medium">{config.startHour === 0 ? '12:00 AM' : config.startHour < 12 ? `${config.startHour}:00 AM` : `${config.startHour - 12}:00 PM`}</span> to <span className="text-white font-medium">{config.endHour === 0 ? '12:00 AM' : config.endHour < 12 ? `${config.endHour}:00 AM` : `${config.endHour - 12}:00 PM`}</span>
                        </p>
                    </div>
                </div>

                {/* Excluded Categories */}
                <div className={`bg-slate-800 rounded-2xl p-6 mb-6 border border-slate-700 ${!config.isEnabled && 'opacity-50 pointer-events-none'}`}>
                    <h2 className="text-xl font-bold text-white mb-2">Excluded Categories</h2>
                    <p className="text-slate-400 text-sm mb-4">These categories will NOT have surge pricing applied</p>

                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {categories.map(cat => {
                            const isExcluded = config.excludedCategories.includes(cat.id);
                            return (
                                <button
                                    key={cat.id}
                                    onClick={() => toggleCategory(cat.id)}
                                    className={`p-3 rounded-xl border text-left transition-all ${isExcluded
                                            ? 'bg-red-500/20 border-red-500/50 text-red-400'
                                            : 'bg-slate-700/50 border-slate-600 text-slate-300 hover:border-slate-500'
                                        }`}
                                >
                                    <div className="flex items-center gap-2">
                                        <span className={`w-5 h-5 rounded border flex items-center justify-center ${isExcluded ? 'bg-red-500 border-red-500' : 'border-slate-500'
                                            }`}>
                                            {isExcluded && <span className="text-white text-xs">✕</span>}
                                        </span>
                                        <span className="font-medium">{cat.name}</span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Save Button */}
                <button
                    onClick={saveConfig}
                    disabled={isSaving}
                    className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl text-white font-bold text-lg hover:from-indigo-500 hover:to-purple-500 disabled:opacity-50 transition-all"
                >
                    {isSaving ? 'Saving...' : '💾 Save Surge Settings'}
                </button>
            </div>
        </div>
    );
}
