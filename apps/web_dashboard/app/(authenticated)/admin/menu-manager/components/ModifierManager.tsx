'use client';

import { useState, useEffect } from 'react';
import { getModifierGroups, getProductModifiers, linkModifier, ModifierGroup } from '../../../../lib/api';

interface ModifierManagerProps {
    productId: string;
}

export default function ModifierManager({ productId }: ModifierManagerProps) {
    const [allGroups, setAllGroups] = useState<ModifierGroup[]>([]);
    const [linkedGroups, setLinkedGroups] = useState<ModifierGroup[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedGroupId, setSelectedGroupId] = useState('');

    useEffect(() => {
        loadData();
    }, [productId]);

    async function loadData() {
        try {
            setIsLoading(true);
            const [groups, currentModifiers] = await Promise.all([
                getModifierGroups(),
                getProductModifiers(productId)
            ]);
            setAllGroups(groups);
            setLinkedGroups(currentModifiers);
        } catch (error) {
            console.error('Failed to load modifiers:', error);
        } finally {
            setIsLoading(false);
        }
    }

    async function handleLink() {
        if (!selectedGroupId) return;
        try {
            await linkModifier(productId, selectedGroupId);
            await loadData(); // Refresh list
            setSelectedGroupId('');
        } catch (error) {
            console.error('Failed to link modifier:', error);
            alert('Failed to link modifier group');
        }
    }

    const unlinkedGroups = allGroups.filter(g => !linkedGroups.find(lg => lg.id === g.id));

    if (isLoading) return <div className="p-4 text-center text-slate-400">Loading modifiers...</div>;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-white">Product Modifiers</h3>
            </div>

            {/* Linked Modifiers List */}
            <div className="space-y-3">
                {linkedGroups.map(group => (
                    <div key={group.id} className="bg-slate-800 border border-slate-700 rounded-lg p-4">
                        <div className="flex justify-between items-start mb-2">
                            <div>
                                <h4 className="text-white font-medium">{group.name}</h4>
                                <p className="text-xs text-slate-400">
                                    Select {group.minSelect} - {group.maxSelect}
                                </p>
                            </div>
                            <button className="text-slate-500 hover:text-red-400 text-sm">Unlink</button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {group.options?.map(opt => (
                                <span key={opt.id} className="px-2 py-1 bg-slate-900 rounded text-xs text-slate-300 border border-slate-700">
                                    {opt.name} (+₹{opt.price})
                                </span>
                            ))}
                        </div>
                    </div>
                ))}
                {linkedGroups.length === 0 && (
                    <div className="p-8 border-2 border-dashed border-slate-800 rounded-xl text-center text-slate-500">
                        No modifiers linked.
                    </div>
                )}
            </div>

            {/* Link New Group */}
            <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-800">
                <h4 className="text-sm font-medium text-slate-300 mb-3">Link Existing Group</h4>
                <div className="flex gap-2">
                    <select
                        value={selectedGroupId}
                        onChange={(e) => setSelectedGroupId(e.target.value)}
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
                    >
                        <option value="">Select Modifier Group...</option>
                        {unlinkedGroups.map(g => (
                            <option key={g.id} value={g.id}>{g.name}</option>
                        ))}
                    </select>
                    <button
                        onClick={handleLink}
                        disabled={!selectedGroupId}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-sm font-medium"
                    >
                        Link
                    </button>
                </div>
                <p className="text-xs text-slate-500 mt-2">
                    Need a new group? Go to <b>Global Settings {'>'} Modifiers</b> to create one.
                </p>
            </div>
        </div>
    );
}
