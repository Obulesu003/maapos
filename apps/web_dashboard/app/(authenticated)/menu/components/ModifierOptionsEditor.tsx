'use client';

import { useState } from 'react';
import * as api from '../../../lib/api';
import { ModifierOption } from '../../../lib/api';
import { useToastActions } from '../../../lib/toast-context';
import { useConfirm } from '../../../lib/confirm-context';

interface ModifierOptionsEditorProps {
  groupId: string;
  options: ModifierOption[];
  onOptionsChange: (options: ModifierOption[]) => void;
}

export function ModifierOptionsEditor({ groupId, options, onOptionsChange }: ModifierOptionsEditorProps) {
  const { error: showError } = useToastActions();
  const { confirm } = useConfirm();
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || newPrice === '') return;
    setAdding(true);
    try {
      const { option } = await api.addModifierOption({
        groupId,
        name: newName.trim(),
        price: Number(newPrice),
      });
      onOptionsChange([...options, { ...option, isAvailable: true, sortOrder: 0 }]);
      setNewName('');
      setNewPrice('');
    } catch (err) {
      showError('Failed to add option');
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (opt: ModifierOption) => {
    // Optimistic update
    const updated = options.map(o =>
      o.id === opt.id ? { ...o, isAvailable: !(o.isAvailable ?? true) } : o
    );
    onOptionsChange(updated);

    try {
      await api.toggleModifierOption(opt.id);
    } catch (err) {
      // Revert
      onOptionsChange(options);
      showError('Failed to toggle availability');
    }
  };

  const handleDelete = async (optionId: string) => {
    if (!await confirm({
      title: 'Delete Option',
      message: 'Delete this modifier option?',
      confirmText: 'Delete',
      type: 'danger'
    })) return;
    try {
      await api.deleteModifierOption(optionId);
      onOptionsChange(options.filter(o => o.id !== optionId));
    } catch (err) {
      showError('Failed to delete option');
    }
  };

  const startEdit = (opt: ModifierOption) => {
    setEditingId(opt.id);
    setEditName(opt.name);
    setEditPrice(String(opt.price));
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName('');
    setEditPrice('');
  };

  const saveEdit = async (optionId: string) => {
    try {
      const result = await api.updateModifierOption(optionId, {
        name: editName.trim(),
        price: Number(editPrice),
      });
      onOptionsChange(options.map(o => o.id === optionId ? { ...o, ...result } : o));
      cancelEdit();
    } catch (err) {
      showError('Failed to update option');
    }
  };

  return (
    <div className="space-y-2 pl-4 border-l-2 border-indigo-500/20">
      {options.length === 0 && (
        <p className="text-sm text-slate-500 italic py-2">No options yet. Add one below.</p>
      )}

      {options.map(opt => {
        const isAvailable = opt.isAvailable ?? true;

        if (editingId === opt.id) {
          return (
            <div key={opt.id} className="flex items-center gap-2 bg-slate-800/50 rounded-lg p-2">
              <input
                autoFocus
                value={editName}
                onChange={e => setEditName(e.target.value)}
                className="flex-1 bg-slate-700 text-white rounded px-2 py-1 text-sm border border-slate-600 focus:border-indigo-500 outline-none"
              />
              <div className="flex items-center gap-1">
                <span className="text-slate-400 text-sm">₹</span>
                <input
                  type="number"
                  step="0.01"
                  value={editPrice}
                  onChange={e => setEditPrice(e.target.value)}
                  className="w-20 bg-slate-700 text-white rounded px-2 py-1 text-sm border border-slate-600 focus:border-indigo-500 outline-none"
                />
              </div>
              <button onClick={() => saveEdit(opt.id)} className="text-emerald-400 hover:text-emerald-300 text-sm font-medium px-2">Save</button>
              <button onClick={cancelEdit} className="text-slate-400 hover:text-slate-300 text-sm px-2">Cancel</button>
            </div>
          );
        }

        return (
          <div
            key={opt.id}
            className={`flex items-center justify-between rounded-lg px-3 py-2 transition-colors ${
              isAvailable ? 'bg-slate-800/30 hover:bg-slate-800/50' : 'bg-slate-900/50 opacity-60'
            }`}
          >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <span className={`text-sm font-medium truncate ${isAvailable ? 'text-white' : 'text-slate-400 line-through'}`}>
                {opt.name}
              </span>
              <span className="text-sm text-indigo-400 shrink-0">
                +₹{opt.price.toFixed(2)}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Available toggle */}
              <button
                onClick={() => handleToggle(opt)}
                className={`relative w-9 h-5 rounded-full transition-colors ${
                  isAvailable ? 'bg-emerald-600' : 'bg-slate-600'
                }`}
                title={isAvailable ? 'Available' : 'Unavailable'}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${
                    isAvailable ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>

              <button
                onClick={() => startEdit(opt)}
                className="text-slate-400 hover:text-indigo-400 text-sm px-1"
                title="Edit"
              >
                Edit
              </button>

              <button
                onClick={() => handleDelete(opt.id)}
                className="text-slate-500 hover:text-red-400 text-lg leading-none px-1"
                title="Delete"
              >
                &times;
              </button>
            </div>
          </div>
        );
      })}

      {/* Add option form */}
      <form onSubmit={handleAdd} className="flex items-center gap-2 pt-2">
        <input
          placeholder="Option name"
          value={newName}
          onChange={e => setNewName(e.target.value)}
          className="flex-1 bg-slate-800 text-white rounded-lg px-3 py-1.5 text-sm border border-slate-700 focus:border-indigo-500 outline-none placeholder-slate-500"
          required
        />
        <div className="flex items-center gap-1">
          <span className="text-slate-400 text-sm">₹</span>
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="0.00"
            value={newPrice}
            onChange={e => setNewPrice(e.target.value)}
            className="w-20 bg-slate-800 text-white rounded-lg px-2 py-1.5 text-sm border border-slate-700 focus:border-indigo-500 outline-none placeholder-slate-500"
            required
          />
        </div>
        <button
          type="submit"
          disabled={adding || !newName.trim()}
          className="px-3 py-1.5 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-500 disabled:opacity-50 transition-colors font-medium"
        >
          {adding ? '...' : '+ Add'}
        </button>
      </form>
    </div>
  );
}
