'use client';

import { useState, useEffect } from 'react';
import { getStaff, Staff } from '../../lib/api';

export default function StaffManagerPage() {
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
      // Mock data
      setStaff([
        { id: '1', name: 'John Manager', phone: '9876543210', role: 'manager', isActive: true, outletId: '1' },
        { id: '2', name: 'Jane Captain', phone: '9876543211', role: 'captain', isActive: true, outletId: '1' },
        { id: '3', name: 'Mike Waiter', phone: '9876543212', role: 'waiter', isActive: true, outletId: '1' },
        { id: '4', name: 'Sarah Waiter', phone: '9876543213', role: 'waiter', isActive: false, outletId: '1' },
      ]);
    } finally {
      setIsLoading(false);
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
            className={`bg-slate-900 rounded-xl border p-4 ${
              member.isActive ? 'border-slate-800' : 'border-slate-800/50 opacity-60'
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
                  className="px-3 py-1 bg-slate-800 rounded text-white text-sm hover:bg-slate-700"
                >
                  Reset PIN
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add/Edit Modal */}
      {(showAddForm || editingStaff) && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-slate-800">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {editingStaff ? 'Edit Staff' : 'Add New Staff'}
              </h2>
              <button
                onClick={() => { setShowAddForm(false); setEditingStaff(null); }}
                className="text-slate-500 hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-sm text-slate-400 mb-1">Name</label>
                <input
                  type="text"
                  defaultValue={editingStaff?.name}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Phone</label>
                <input
                  type="tel"
                  defaultValue={editingStaff?.phone}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Role</label>
                <select
                  defaultValue={editingStaff?.role}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                >
                  {roles.map(role => (
                    <option key={role} value={role} className="capitalize">{role}</option>
                  ))}
                </select>
              </div>
              {!editingStaff && (
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Initial PIN</label>
                  <input
                    type="password"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white"
                    placeholder="4-digit PIN"
                    maxLength={4}
                  />
                </div>
              )}
            </div>
            <div className="p-4 border-t border-slate-800 flex gap-2">
              <button
                onClick={() => { setShowAddForm(false); setEditingStaff(null); }}
                className="flex-1 py-2 bg-slate-800 rounded-lg text-white"
              >
                Cancel
              </button>
              <button
                className="flex-1 py-2 bg-indigo-600 rounded-lg text-white"
              >
                {editingStaff ? 'Save Changes' : 'Add Staff'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
