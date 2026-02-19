import { useState, useEffect } from 'react';
import * as api from '../../lib/api';
import { ModifierGroup, ModifierOption } from '../../lib/api';
import { useToastActions } from '../../lib/toast-context';

interface ModifierGroupModalProps {
    onClose: () => void;
}

export function ModifierGroupModal({ onClose }: ModifierGroupModalProps) {
    const { error: showError } = useToastActions();
    const [groups, setGroups] = useState<ModifierGroup[]>([]);
    const [selectedGroup, setSelectedGroup] = useState<ModifierGroup | null>(null);
    const [options, setOptions] = useState<ModifierOption[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // New Group State
    const [newGroupName, setNewGroupName] = useState('');
    const [newGroupMin, setNewGroupMin] = useState(0);
    const [newGroupMax, setNewGroupMax] = useState(1);

    // New Option State
    const [newOptionName, setNewOptionName] = useState('');
    const [newOptionPrice, setNewOptionPrice] = useState('');

    useEffect(() => {
        fetchGroups();
    }, []);

    useEffect(() => {
        if (selectedGroup) {
            fetchOptions(selectedGroup.id);
        } else {
            setOptions([]);
        }
    }, [selectedGroup]);

    const fetchGroups = async () => {
        try {
            setIsLoading(true);
            const data = await api.getModifierGroups();
            setGroups(data);
        } catch (err) {
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };

    const fetchOptions = async (groupId: string) => {
        const data = await api.getModifierOptions(groupId);
        setOptions(data);
    };

    const handleCreateGroup = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const { group } = await api.createModifierGroup({
                name: newGroupName,
                minSelect: newGroupMin,
                maxSelect: newGroupMax
            });
            setGroups([...groups, group]);
            setNewGroupName('');
            setSelectedGroup(group);
        } catch (err) {
            showError('Failed to create group');
        }
    };

    const handleDeleteOption = async (optionId: string) => {
        try {
            await api.deleteModifierOption(optionId);
            setOptions(prev => prev.filter(o => o.id !== optionId));
        } catch (err) {
            showError('Failed to delete option');
        }
    };

    const handleAddOption = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedGroup) return;

        try {
            const { option } = await api.addModifierOption({
                groupId: selectedGroup.id,
                name: newOptionName,
                price: Number(newOptionPrice)
            });
            setOptions([...options, option]);
            setNewOptionName('');
            setNewOptionPrice('');
        } catch (err) {
            showError('Failed to add option');
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden flex h-[80vh]">

                {/* Left Sidebar: Groups */}
                <div className="w-1/3 border-r border-slate-700 flex flex-col">
                    <div className="p-4 border-b border-slate-700 bg-slate-800/50">
                        <h3 className="text-white font-bold mb-2">Modifier Groups</h3>
                        <form onSubmit={handleCreateGroup} className="space-y-2">
                            <input
                                placeholder="Group Name (e.g. Size)"
                                value={newGroupName}
                                onChange={e => setNewGroupName(e.target.value)}
                                className="w-full bg-slate-800 text-white rounded px-2 py-1 text-sm border border-slate-600"
                                required
                            />
                            <div className="flex gap-2">
                                <input
                                    type="number" placeholder="Min"
                                    value={newGroupMin}
                                    onChange={e => setNewGroupMin(Number(e.target.value))}
                                    className="w-1/2 bg-slate-800 text-white rounded px-2 py-1 text-sm border border-slate-600"
                                />
                                <input
                                    type="number" placeholder="Max"
                                    value={newGroupMax}
                                    onChange={e => setNewGroupMax(Number(e.target.value))}
                                    className="w-1/2 bg-slate-800 text-white rounded px-2 py-1 text-sm border border-slate-600"
                                />
                            </div>
                            <button type="submit" className="w-full bg-indigo-600 text-white text-sm py-1 rounded hover:bg-indigo-500">
                                + Create Group
                            </button>
                        </form>
                    </div>
                    <div className="flex-1 overflow-y-auto p-2 space-y-1">
                        {isLoading ? <div className="text-slate-400 text-center p-4">Loading...</div> :
                            groups.map(g => (
                                <div
                                    key={g.id}
                                    onClick={() => setSelectedGroup(g)}
                                    className={`p-3 rounded cursor-pointer transition-colors ${selectedGroup?.id === g.id ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
                                >
                                    <div className="font-medium">{g.name}</div>
                                    <div className="text-xs opacity-70">Select: {g.minSelect}-{g.maxSelect}</div>
                                </div>
                            ))}
                    </div>
                </div>

                {/* Right Content: Options */}
                <div className="flex-1 flex flex-col bg-slate-900">
                    <div className="p-4 border-b border-slate-700 flex justify-between items-center">
                        <h3 className="text-xl font-bold text-white">
                            {selectedGroup ? `Options for "${selectedGroup.name}"` : 'Select a Group'}
                        </h3>
                        <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl">&times;</button>
                    </div>

                    {selectedGroup ? (
                        <div className="flex-1 flex flex-col">
                            <div className="p-4 bg-slate-800/30 border-b border-slate-700">
                                <form onSubmit={handleAddOption} className="flex gap-2">
                                    <input
                                        placeholder="Option Name (e.g. Small)"
                                        value={newOptionName}
                                        onChange={e => setNewOptionName(e.target.value)}
                                        className="flex-1 bg-slate-800 text-white rounded px-3 py-2 border border-slate-600"
                                        required
                                    />
                                    <input
                                        type="number" placeholder="Price (+₹)"
                                        value={newOptionPrice}
                                        onChange={e => setNewOptionPrice(e.target.value)}
                                        className="w-24 bg-slate-800 text-white rounded px-3 py-2 border border-slate-600"
                                        required
                                    />
                                    <button type="submit" className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-500 font-medium">
                                        Add
                                    </button>
                                </form>
                            </div>

                            <div className="flex-1 overflow-y-auto p-4">
                                <table className="w-full text-left text-sm text-slate-300">
                                    <thead className="bg-slate-800/50 text-slate-400 uppercase font-medium">
                                        <tr>
                                            <th className="p-3">Name</th>
                                            <th className="p-3">Price</th>
                                            <th className="p-3 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-700">
                                        {options.length === 0 ? (
                                            <tr><td colSpan={3} className="p-4 text-center text-slate-500">No options yet</td></tr>
                                        ) : options.map(opt => (
                                            <tr key={opt.id} className="hover:bg-slate-800/30">
                                                <td className="p-3 font-medium text-white">{opt.name}</td>
                                                <td className="p-3 text-indigo-400">+₹{opt.price}</td>
                                                <td className="p-3 text-right text-slate-500">
                                                    <button onClick={() => handleDeleteOption(opt.id)} className="hover:text-red-400">&times;</button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ) : (
                        <div className="flex-1 flex items-center justify-center text-slate-500">
                            Select or create a modifier group to manage options
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
