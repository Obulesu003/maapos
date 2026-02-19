'use client';

import { useState, useEffect } from 'react';
import * as api from '../../../lib/api';
import { ModifierGroup, ModifierOption } from '../../../lib/api';
import { ModifierOptionsEditor } from './ModifierOptionsEditor';
import { ProductModifierAssigner } from './ProductModifierAssigner';
import { useToastActions } from '../../../lib/toast-context';
import { useConfirm } from '../../../lib/confirm-context';

export function ModifierGroupsManager() {
  const { error: showError } = useToastActions();
  const { confirm } = useConfirm();
  const [groups, setGroups] = useState<ModifierGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Create group form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newMin, setNewMin] = useState(0);
  const [newMax, setNewMax] = useState(1);
  const [creating, setCreating] = useState(false);

  // Edit group
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editMin, setEditMin] = useState(0);
  const [editMax, setEditMax] = useState(1);

  // Product assigner
  const [assignerGroup, setAssignerGroup] = useState<ModifierGroup | null>(null);

  useEffect(() => {
    fetchGroups();
  }, []);

  const fetchGroups = async () => {
    try {
      setIsLoading(true);
      const data = await api.getModifierGroups();
      setGroups(data);
    } catch (err) {
      console.error('Failed to load modifier groups', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const { group } = await api.createModifierGroup({
        name: newName.trim(),
        minSelect: newMin,
        maxSelect: newMax,
      });
      setGroups(prev => [...prev, { ...group, options: [] }]);
      setNewName('');
      setNewMin(0);
      setNewMax(1);
      setShowCreateForm(false);
      setExpandedId(group.id);
    } catch (err) {
      showError('Failed to create group');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (groupId: string) => {
    const group = groups.find(g => g.id === groupId);
    if (!await confirm({
      title: 'Delete Modifier Group',
      message: `Delete "${group?.name}" and all its options? This cannot be undone.`,
      confirmText: 'Delete',
      type: 'danger'
    })) return;
    try {
      await api.deleteModifierGroup(groupId);
      setGroups(prev => prev.filter(g => g.id !== groupId));
      if (expandedId === groupId) setExpandedId(null);
    } catch (err) {
      showError('Failed to delete group');
    }
  };

  const startEditGroup = (group: ModifierGroup) => {
    setEditingGroupId(group.id);
    setEditName(group.name);
    setEditMin(group.minSelect);
    setEditMax(group.maxSelect);
  };

  const cancelEditGroup = () => {
    setEditingGroupId(null);
  };

  const saveEditGroup = async (groupId: string) => {
    try {
      const result = await api.updateModifierGroup(groupId, {
        name: editName.trim(),
        minSelect: editMin,
        maxSelect: editMax,
      });
      setGroups(prev =>
        prev.map(g => g.id === groupId ? { ...g, ...result } : g)
      );
      setEditingGroupId(null);
    } catch (err) {
      showError('Failed to update group');
    }
  };

  const handleOptionsChange = (groupId: string, newOptions: ModifierOption[]) => {
    setGroups(prev =>
      prev.map(g => g.id === groupId ? { ...g, options: newOptions } : g)
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <div key={i} className="bg-slate-800/50 rounded-xl p-5 animate-pulse">
            <div className="h-5 bg-slate-700 rounded w-1/3 mb-2" />
            <div className="h-4 bg-slate-700/50 rounded w-1/5" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Add-on Groups</h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Manage modifier groups, options, and product assignments
          </p>
        </div>
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-500 transition-colors text-sm font-medium shadow-lg shadow-indigo-600/20"
        >
          + Create Group
        </button>
      </div>

      {/* Create form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreate}
          className="bg-slate-800/50 border border-white/5 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-white">New Modifier Group</h3>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              autoFocus
              placeholder="Group name (e.g. Size, Toppings)"
              value={newName}
              onChange={e => setNewName(e.target.value)}
              className="flex-1 bg-slate-900 text-white rounded-lg px-3 py-2 text-sm border border-slate-700 focus:border-indigo-500 outline-none placeholder-slate-500"
              required
            />
            <div className="flex gap-2">
              <label className="flex flex-col">
                <span className="text-xs text-slate-400 mb-1">Min Select</span>
                <select
                  value={newMin}
                  onChange={e => setNewMin(Number(e.target.value))}
                  className="bg-slate-900 text-white rounded-lg px-3 py-2 text-sm border border-slate-700 focus:border-indigo-500 outline-none"
                >
                  <option value={0}>0 (Optional)</option>
                  <option value={1}>1 (Required)</option>
                </select>
              </label>
              <label className="flex flex-col">
                <span className="text-xs text-slate-400 mb-1">Max Select</span>
                <select
                  value={newMax}
                  onChange={e => setNewMax(Number(e.target.value))}
                  className="bg-slate-900 text-white rounded-lg px-3 py-2 text-sm border border-slate-700 focus:border-indigo-500 outline-none"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2 text-slate-400 hover:text-white text-sm transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating || !newName.trim()}
              className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-500 disabled:opacity-50 transition-colors font-medium"
            >
              {creating ? 'Creating...' : 'Create Group'}
            </button>
          </div>
        </form>
      )}

      {/* Groups list */}
      {groups.length === 0 ? (
        <div className="text-center py-16 bg-slate-800/30 rounded-xl border border-white/5">
          <div className="text-4xl mb-3 opacity-50">&#9881;</div>
          <h3 className="text-lg font-medium text-white mb-1">No modifier groups yet</h3>
          <p className="text-slate-400 text-sm">Create a group like "Size" or "Toppings" to get started.</p>
        </div>
      ) : (
        groups.map(group => {
          const isExpanded = expandedId === group.id;
          const isEditing = editingGroupId === group.id;
          const optionCount = group.options?.length || 0;

          return (
            <div
              key={group.id}
              className="bg-slate-800/50 border border-white/5 rounded-xl overflow-hidden transition-all"
            >
              {/* Group header */}
              <div className="p-4 flex items-center gap-3">
                {/* Expand toggle */}
                <button
                  onClick={() => setExpandedId(isExpanded ? null : group.id)}
                  className="text-slate-400 hover:text-white transition-colors text-sm"
                >
                  <span className={`inline-block transition-transform ${isExpanded ? 'rotate-90' : ''}`}>
                    &#9656;
                  </span>
                </button>

                {isEditing ? (
                  <div className="flex-1 flex flex-col sm:flex-row gap-2">
                    <input
                      autoFocus
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      className="flex-1 bg-slate-900 text-white rounded-lg px-3 py-1.5 text-sm border border-slate-700 focus:border-indigo-500 outline-none"
                    />
                    <div className="flex gap-2 items-center">
                      <select
                        value={editMin}
                        onChange={e => setEditMin(Number(e.target.value))}
                        className="bg-slate-900 text-white rounded-lg px-2 py-1.5 text-xs border border-slate-700 outline-none"
                      >
                        <option value={0}>Min: 0</option>
                        <option value={1}>Min: 1</option>
                      </select>
                      <select
                        value={editMax}
                        onChange={e => setEditMax(Number(e.target.value))}
                        className="bg-slate-900 text-white rounded-lg px-2 py-1.5 text-xs border border-slate-700 outline-none"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                          <option key={n} value={n}>Max: {n}</option>
                        ))}
                      </select>
                      <button onClick={() => saveEditGroup(group.id)} className="text-emerald-400 hover:text-emerald-300 text-sm font-medium">Save</button>
                      <button onClick={cancelEditGroup} className="text-slate-400 hover:text-slate-300 text-sm">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      className="flex-1 cursor-pointer"
                      onClick={() => setExpandedId(isExpanded ? null : group.id)}
                    >
                      <div className="flex items-center gap-3">
                        <h3 className="text-white font-semibold text-sm">{group.name}</h3>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">
                          {optionCount} option{optionCount !== 1 ? 's' : ''}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Select {group.minSelect === 0 ? 'optional' : 'required'}, max {group.maxSelect}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => setAssignerGroup(group)}
                        className="px-3 py-1.5 text-xs bg-slate-700/50 text-slate-300 rounded-lg hover:bg-slate-700 hover:text-white transition-colors"
                        title="Assign to products"
                      >
                        Assign
                      </button>
                      <button
                        onClick={() => startEditGroup(group)}
                        className="px-2 py-1.5 text-xs text-slate-400 hover:text-indigo-400 transition-colors"
                        title="Edit group"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(group.id)}
                        className="px-2 py-1.5 text-xs text-slate-500 hover:text-red-400 transition-colors"
                        title="Delete group"
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Expanded: Options editor */}
              {isExpanded && (
                <div className="px-4 pb-4 pt-0">
                  <ModifierOptionsEditor
                    groupId={group.id}
                    options={group.options || []}
                    onOptionsChange={(opts) => handleOptionsChange(group.id, opts)}
                  />
                </div>
              )}
            </div>
          );
        })
      )}

      {/* Product Assigner Modal */}
      {assignerGroup && (
        <ProductModifierAssigner
          group={assignerGroup}
          onClose={() => setAssignerGroup(null)}
        />
      )}
    </div>
  );
}
