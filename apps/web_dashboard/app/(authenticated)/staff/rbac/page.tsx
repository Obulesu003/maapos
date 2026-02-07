'use client';

import { useState } from 'react';

// Role definitions with permissions
const roles = [
  {
    id: 'waiter',
    name: 'Waiter',
    description: 'Basic order taking and table service',
    permissions: ['take_order', 'view_menu', 'print_kot', 'view_own_orders'],
    color: 'bg-blue-500',
  },
  {
    id: 'captain',
    name: 'Captain',
    description: 'Senior waiter with additional privileges',
    permissions: ['take_order', 'view_menu', 'print_kot', 'view_own_orders', 'apply_discount_5', 'view_team_orders', 'void_item'],
    color: 'bg-purple-500',
  },
  {
    id: 'manager',
    name: 'Manager',
    description: 'Full operational control',
    permissions: ['take_order', 'view_menu', 'print_kot', 'view_own_orders', 'apply_discount_25', 'view_all_orders', 'void_order', 'view_reports', 'manage_staff', 'edit_menu'],
    color: 'bg-amber-500',
  },
  {
    id: 'admin',
    name: 'Admin',
    description: 'Complete system access',
    permissions: ['*'], // All permissions
    color: 'bg-red-500',
  },
];

const allPermissions = [
  { id: 'take_order', name: 'Take Order', category: 'Orders' },
  { id: 'view_menu', name: 'View Menu', category: 'Menu' },
  { id: 'print_kot', name: 'Print KOT', category: 'Kitchen' },
  { id: 'view_own_orders', name: 'View Own Orders', category: 'Orders' },
  { id: 'view_team_orders', name: 'View Team Orders', category: 'Orders' },
  { id: 'view_all_orders', name: 'View All Orders', category: 'Orders' },
  { id: 'void_item', name: 'Void Item', category: 'Orders' },
  { id: 'void_order', name: 'Void Order', category: 'Orders' },
  { id: 'apply_discount_5', name: 'Apply Discount (5%)', category: 'Billing' },
  { id: 'apply_discount_25', name: 'Apply Discount (25%)', category: 'Billing' },
  { id: 'view_reports', name: 'View Reports', category: 'Analytics' },
  { id: 'manage_staff', name: 'Manage Staff', category: 'Admin' },
  { id: 'edit_menu', name: 'Edit Menu', category: 'Menu' },
  { id: 'manage_inventory', name: 'Manage Inventory', category: 'Inventory' },
  { id: 'view_dashboard', name: 'View Dashboard', category: 'Analytics' },
];

export default function StaffRbacPage() {
  const [selectedRole, setSelectedRole] = useState(roles[0]);
  const [editMode, setEditMode] = useState(false);
  const [rolePermissions, setRolePermissions] = useState<string[]>(selectedRole.permissions);

  const handleRoleSelect = (role: typeof roles[0]) => {
    setSelectedRole(role);
    setRolePermissions(role.permissions);
    setEditMode(false);
  };

  const togglePermission = (permId: string) => {
    if (!editMode) return;
    setRolePermissions(prev => 
      prev.includes(permId) ? prev.filter(p => p !== permId) : [...prev, permId]
    );
  };

  const hasPermission = (permId: string) => {
    if (rolePermissions.includes('*')) return true;
    return rolePermissions.includes(permId);
  };

  const categories = Array.from(new Set(allPermissions.map(p => p.category)));

  return (
    <div className="min-h-screen bg-slate-900 p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Staff Roles & Permissions</h1>
            <p className="text-slate-400">Configure what each role can access</p>
          </div>
          <button className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700">
            + Create Custom Role
          </button>
        </div>

        <div className="grid grid-cols-3 gap-8">
          {/* Role List */}
          <div className="space-y-3">
            <h3 className="text-sm text-slate-400 uppercase tracking-wide mb-4">Roles</h3>
            {roles.map(role => (
              <button
                key={role.id}
                onClick={() => handleRoleSelect(role)}
                className={`w-full p-4 rounded-xl text-left transition ${
                  selectedRole.id === role.id
                    ? 'bg-slate-700 border-2 border-indigo-500'
                    : 'bg-slate-800 hover:bg-slate-750 border-2 border-transparent'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${role.color}`} />
                  <div>
                    <p className="text-white font-medium">{role.name}</p>
                    <p className="text-sm text-slate-400">{role.description}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Permissions Matrix */}
          <div className="col-span-2 bg-slate-800 rounded-xl p-6">
            <div className="flex justify-between items-center mb-6">
              <div className="flex items-center gap-3">
                <div className={`w-4 h-4 rounded-full ${selectedRole.color}`} />
                <h2 className="text-xl font-semibold text-white">{selectedRole.name} Permissions</h2>
              </div>
              {editMode ? (
                <div className="flex gap-2">
                  <button
                    onClick={() => setEditMode(false)}
                    className="px-4 py-2 bg-slate-700 text-white rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        const response = await fetch('/api/updateRolePermissions', {
                          method: 'PUT',
                          headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${localStorage.getItem('token')}`,
                          },
                          body: JSON.stringify({
                            roleId: selectedRole.id,
                            permissions: rolePermissions,
                          }),
                        });
                        if (response.ok) {
                          setEditMode(false);
                          alert('Permissions saved successfully!');
                        } else {
                          const err = await response.json();
                          alert('Failed: ' + err.error);
                        }
                      } catch (e) {
                        alert('Network error');
                      }
                    }}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg"
                  >
                    Save Changes
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setEditMode(true)}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg"
                >
                  Edit Permissions
                </button>
              )}
            </div>

            {selectedRole.permissions.includes('*') ? (
              <div className="bg-red-900/30 border border-red-800 rounded-lg p-4 text-center">
                <p className="text-red-400 font-medium">⚡ Admin has ALL permissions</p>
                <p className="text-sm text-red-400/70">This role cannot be restricted</p>
              </div>
            ) : (
              <div className="space-y-6">
                {categories.map(category => (
                  <div key={category}>
                    <h4 className="text-sm text-slate-500 uppercase tracking-wide mb-3">{category}</h4>
                    <div className="grid grid-cols-2 gap-2">
                      {allPermissions
                        .filter(p => p.category === category)
                        .map(perm => (
                          <button
                            key={perm.id}
                            onClick={() => togglePermission(perm.id)}
                            className={`p-3 rounded-lg text-left transition flex items-center justify-between ${
                              hasPermission(perm.id)
                                ? 'bg-green-900/30 border border-green-800'
                                : 'bg-slate-700 border border-slate-600'
                            } ${editMode ? 'hover:opacity-80 cursor-pointer' : 'cursor-default'}`}
                          >
                            <span className={hasPermission(perm.id) ? 'text-green-400' : 'text-slate-400'}>
                              {perm.name}
                            </span>
                            {hasPermission(perm.id) && <span className="text-green-400">✓</span>}
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
