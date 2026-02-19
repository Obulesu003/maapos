'use client';

import { useState, useEffect } from 'react';
import { getStaff, createStaff, updateStaff, Staff } from '../../../lib/api';
import { useToastActions } from '../../../lib/toast-context';
import { useConfirm } from '../../../lib/confirm-context';

export default function StaffManagerPage() {
  const { success: showSuccess, error: showError } = useToastActions();
  const { confirm } = useConfirm();
  const [staff, setStaff] = useState<Staff[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    loadStaff();
  }, []);

  async function loadStaff() {
    try {
      setIsLoading(true);
      const data = await getStaff();
      setStaff(data);
    } catch (error) {
      console.error('Failed to load staff:', error);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSaveStaff(e: React.FormEvent) {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);

    // Manual extraction since we need specific types
    const name = formData.get('name') as string;
    const phone = formData.get('phone') as string;
    const role = formData.get('role') as string;
    const pin = formData.get('pin') as string;

    // Get current user outlet ID (fallback to first found or local storage)
    const userStr = localStorage.getItem('maa_user');
    const user = userStr ? JSON.parse(userStr) : {};
    const outletId = user.outletId || 'default-outlet-id';

    try {
      if (editingStaff) {
        await updateStaff(editingStaff.id, {
          name,
          phone,
          role,
          // Only update PIN if provided
          ...(pin ? { pin } : {})
        });
      } else {
        if (!pin) {
          showError('Password is required for new staff');
          return;
        }
        await createStaff({ name, phone, role, pin, outletId });
      }

      // Refresh list
      await loadStaff();
      setShowAddForm(false);
      setEditingStaff(null);
      showSuccess(editingStaff ? 'Staff updated successfully' : 'Staff added successfully');
    } catch (err: any) {
      console.error('Failed to save staff:', err);
      showError(err.message || 'Failed to save staff');
    }
  }

  async function toggleStaffStatus(member: Staff) {
    const action = member.isActive ? 'deactivate' : 'activate';
    if (!await confirm({
      title: `${member.isActive ? 'Deactivate' : 'Activate'} Staff`,
      message: `Are you sure you want to ${action} ${member.name}?`,
      confirmText: member.isActive ? 'Deactivate' : 'Activate',
      type: member.isActive ? 'danger' : 'info'
    })) return;
    try {
      await updateStaff(member.id, { isActive: !member.isActive });
      await loadStaff();
      showSuccess(`${member.name} ${action}d successfully`);
    } catch (e: any) {
      console.error(e);
      showError(e.message || 'Failed to update status');
    }
  }

  const filteredStaff = staff.filter(s => {
    const matchesSearch = !searchQuery ||
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.phone.includes(searchQuery);
    const matchesRole = !selectedRole || s.role === selectedRole;
    return matchesSearch && matchesRole;
  });

  const roles = ['admin', 'manager', 'captain', 'waiter'];

  function getRoleColor(role: string) {
    switch (role) {
      case 'admin': return 'bg-red-500/20 text-red-400';
      case 'manager': return 'bg-indigo-500/20 text-indigo-400';
      case 'captain': return 'bg-amber-500/20 text-amber-400';
      case 'waiter': return 'bg-emerald-500/20 text-emerald-400';
      default: return 'bg-slate-500/20 text-slate-400';
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  return (
    <div className="p-6 min-h-screen bg-slate-950">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Staff Manager</h1>
          <p className="text-slate-400 mt-1">
            {staff.length} total | {staff.filter(s => s.isActive).length} active
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="px-4 py-2 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500"
        >
          + Add Staff
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-4 mb-6">
        <input
          type="text"
          placeholder="Search by name or phone..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
        />
        <select
          value={selectedRole || ''}
          onChange={(e) => setSelectedRole(e.target.value || null)}
          className="bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
        >
          <option value="">All Roles</option>
          {roles.map(role => (
            <option key={role} value={role} className="capitalize">{role}</option>
          ))}
        </select>
      </div>

      {/* Staff Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredStaff.map(member => (
          <div
            key={member.id}
            className={`bg-slate-900 rounded-xl border p-4 ${member.isActive ? 'border-slate-800' : 'border-slate-800/50 opacity-60'
              }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center">
                  <span className="text-xl font-bold text-indigo-400">
                    {member.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <p className="font-medium text-white">{member.name}</p>
                  <p className="text-sm text-slate-500">{member.phone}</p>
                </div>
              </div>
              <span className={`px-2 py-1 rounded text-xs font-medium capitalize ${getRoleColor(member.role)}`}>
                {member.role}
              </span>
            </div>

            <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-800">
              <span className={`text-sm ${member.isActive ? 'text-emerald-400' : 'text-slate-500'}`}>
                {member.isActive ? '● Active' : '○ Inactive'}
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setEditingStaff(member)}
                  className="px-3 py-1 bg-slate-800 rounded text-white text-sm hover:bg-slate-700"
                >
                  Edit
                </button>
                <button
                  onClick={() => toggleStaffStatus(member)}
                  className={`px-3 py-1 rounded text-white text-sm ${member.isActive ? 'bg-red-900/50 text-red-200 hover:bg-red-900' : 'bg-emerald-900/50 text-emerald-200 hover:bg-emerald-900'}`}
                >
                  {member.isActive ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add/Edit Modal */}
      {(showAddForm || editingStaff) && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <form onSubmit={handleSaveStaff} className="bg-slate-900 border border-white/5 rounded-2xl w-full max-w-md shadow-2xl flex flex-col max-h-[85vh]">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {editingStaff ? 'Edit Staff' : 'Add New Staff'}
              </h2>
              <button
                type="button"
                onClick={() => { setShowAddForm(false); setEditingStaff(null); }}
                className="text-slate-500 hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-4 flex-1 overflow-y-auto">
              <div>
                <label className="block text-sm text-slate-400 mb-1">Name</label>
                <input
                  name="name"
                  type="text"
                  defaultValue={editingStaff?.name}
                  required
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Phone</label>
                <input
                  name="phone"
                  type="tel"
                  defaultValue={editingStaff?.phone}
                  required
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Role</label>
                <select
                  name="role"
                  defaultValue={editingStaff?.role || 'waiter'}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                >
                  {roles.map(role => (
                    <option key={role} value={role} className="capitalize">{role}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">
                  {editingStaff ? 'New Password (Leave blank to keep current)' : 'Password'}
                </label>
                <input
                  name="pin"
                  type="password"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                  placeholder="Enter password"
                  maxLength={50}
                  minLength={4}
                  required={!editingStaff}
                />
              </div>
            </div>
            <div className="p-4 border-t border-slate-800 flex gap-2">
              <button
                type="button"
                onClick={() => { setShowAddForm(false); setEditingStaff(null); }}
                className="flex-1 py-2 bg-slate-800 rounded-lg text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 bg-indigo-600 rounded-lg text-white"
              >
                {editingStaff ? 'Save Changes' : 'Add Staff'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
