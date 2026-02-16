'use client';

import { useState, useEffect } from 'react';
import {
  Monitor,
  Tv,
  Tablet,
  Eye,
  Settings,
  Users,
  Lock,
  Activity,
  BarChart3,
  Clock,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Plus,
  Edit,
  Trash2,
  Save,
  Shield,
  User as UserIcon,
  GitBranch,
} from 'lucide-react';
import {
  getStations,
  getKdsCredentials,
  getCategoryStationMappings,
  updateCategoryStation,
  excludeCategoryFromKds,
} from '../../lib/api';

export default function KdsManagePage() {
  const [activeTab, setActiveTab] = useState<'overview' | 'stations' | 'credentials' | 'analytics' | 'settings' | 'routing'>(
    'overview'
  );
  const [stations, setStations] = useState<any[]>([]);
  const [credentials, setCredentials] = useState<any[]>([]);
  const [editingCredential, setEditingCredential] = useState<string | null>(null);
  const [categoryMappings, setCategoryMappings] = useState<any[]>([]);

  useEffect(() => {
    getStations('11111111-1111-1111-1111-111111111111')
      .then(setStations)
      .catch(console.error);
    getKdsCredentials()
      .then(setCredentials)
      .catch(console.error);
    getCategoryStationMappings()
      .then(setCategoryMappings)
      .catch(console.error);
  }, []);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: Monitor },
    { id: 'stations', label: 'Stations', icon: Users },
    { id: 'credentials', label: 'PIN Management', icon: Lock },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'routing', label: 'Category Routing', icon: GitBranch },
  ];

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">KDS Management</h1>
        <p className="text-slate-600">Manage your Kitchen Display System configuration and operations</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-slate-200 pb-2 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-indigo-600 text-white shadow-lg'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="font-medium">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="space-y-6">
        {activeTab === 'overview' && <OverviewTab stations={stations} />}
        {activeTab === 'stations' && <StationsTab stations={stations} setStations={setStations} />}
        {activeTab === 'credentials' && (
          <CredentialsTab
            credentials={credentials}
            editingCredential={editingCredential}
            setEditingCredential={setEditingCredential}
          />
        )}
        {activeTab === 'analytics' && <AnalyticsTab />}
        {activeTab === 'settings' && <SettingsTab />}
        {activeTab === 'routing' && (
          <CategoryRoutingTab
            categoryMappings={categoryMappings}
            setCategoryMappings={setCategoryMappings}
            stations={stations}
          />
        )}
      </div>
    </div>
  );
}

function OverviewTab({ stations }: { stations: any[] }) {
  const stats = [
    { label: 'Active Stations', value: stations.length, icon: Users, color: 'bg-blue-500', trend: '+2' },
    { label: 'Orders Today', value: 147, icon: Activity, color: 'bg-green-500', trend: '+12%' },
    { label: 'Avg TAT', value: '12m', icon: Clock, color: 'bg-amber-500', trend: '-3m' },
    { label: 'Efficiency', value: '94%', icon: TrendingUp, color: 'bg-purple-500', trend: '+5%' },
  ];

  const displayModes = [
    { name: 'Standard Grid', icon: Monitor, active: 3, description: 'Multi-column responsive layout' },
    { name: 'TV Mode', icon: Tv, active: 1, description: 'Auto-scrolling display' },
    { name: 'Tablet Mode', icon: Tablet, active: 2, description: '2-column touch layout' },
    { name: 'Expo Mode', icon: Eye, active: 1, description: 'Ready-only pickup view' },
  ];

  return (
    <div className="space-y-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-4">
                <div className={`${stat.color} p-3 rounded-lg`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <span className="text-sm font-medium text-green-600">{stat.trend}</span>
              </div>
              <div className="text-3xl font-bold text-slate-900 mb-1">{stat.value}</div>
              <div className="text-sm text-slate-600">{stat.label}</div>
            </div>
          );
        })}
      </div>

      {/* Display Modes */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Display Modes</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {displayModes.map((mode) => {
            const Icon = mode.icon;
            return (
              <div key={mode.name} className="border border-slate-200 rounded-lg p-4">
                <div className="flex items-center gap-3 mb-2">
                  <Icon className="w-5 h-5 text-slate-600" />
                  <span className="font-medium text-slate-900">{mode.name}</span>
                </div>
                <p className="text-sm text-slate-600 mb-2">{mode.description}</p>
                <div className="text-lg font-bold text-indigo-600">{mode.active} active</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Recent Activity</h2>
        <div className="space-y-3">
          {[
            { station: 'Grill Station', status: 'online', time: '2 min ago', icon: CheckCircle2, color: 'text-green-500' },
            { station: 'Fryer Station', status: 'online', time: '5 min ago', icon: CheckCircle2, color: 'text-green-500' },
            { station: 'Expo (Central)', status: 'online', time: '10 min ago', icon: CheckCircle2, color: 'text-green-500' },
            { station: 'Salad Station', status: 'offline', time: '1 hour ago', icon: XCircle, color: 'text-red-500' },
          ].map((activity, i) => {
            const Icon = activity.icon;
            return (
              <div key={i} className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0">
                <div className="flex items-center gap-3">
                  <Icon className={`w-5 h-5 ${activity.color}`} />
                  <div>
                    <div className="font-medium text-slate-900">{activity.station}</div>
                    <div className="text-sm text-slate-600">{activity.status}</div>
                  </div>
                </div>
                <span className="text-sm text-slate-500">{activity.time}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StationsTab({ stations, setStations }: { stations: any[]; setStations: (s: any[]) => void }) {
  const [isAddingStation, setIsAddingStation] = useState(false);
  const [newStation, setNewStation] = useState({ name: '', description: '' });

  const handleAddStation = () => {
    if (newStation.name) {
      const station = {
        id: Date.now().toString(),
        name: newStation.name,
        description: newStation.description,
        createdAt: new Date().toISOString(),
      };
      setStations([...stations, station]);
      setNewStation({ name: '', description: '' });
      setIsAddingStation(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Add Station Button */}
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-slate-900">Kitchen Stations</h2>
        <button
          onClick={() => setIsAddingStation(true)}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Station
        </button>
      </div>

      {/* Add Station Form */}
      {isAddingStation && (
        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
          <h3 className="font-semibold text-slate-900 mb-4">New Station</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <input
              type="text"
              placeholder="Station Name"
              value={newStation.name}
              onChange={(e) => setNewStation({ ...newStation, name: e.target.value })}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
            />
            <input
              type="text"
              placeholder="Description (optional)"
              value={newStation.description}
              onChange={(e) => setNewStation({ ...newStation, description: e.target.value })}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleAddStation}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors"
            >
              Save Station
            </button>
            <button
              onClick={() => setIsAddingStation(false)}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Stations List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {stations.map((station) => (
          <div key={station.id} className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="font-semibold text-slate-900 mb-1">{station.name}</h3>
                <p className="text-sm text-slate-600">{station.description || 'No description'}</p>
              </div>
              <div className="flex gap-1">
                <button className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                  <Edit className="w-4 h-4 text-slate-600" />
                </button>
                <button className="p-2 hover:bg-red-50 rounded-lg transition-colors">
                  <Trash2 className="w-4 h-4 text-red-600" />
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <div className="w-2 h-2 rounded-full bg-green-500"></div>
              <span className="text-slate-600">Active</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CredentialsTab({
  credentials,
  editingCredential,
  setEditingCredential,
}: {
  credentials: any[];
  editingCredential: string | null;
  setEditingCredential: (id: string | null) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 mb-4">
        <Lock className="w-5 h-5 text-slate-600" />
        <h2 className="text-lg font-semibold text-slate-900">PIN Management</h2>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm text-amber-900 font-medium">Security Notice</p>
            <p className="text-sm text-amber-800 mt-1">
              Changing PINs will require all station operators to re-authenticate. Make sure to communicate new PINs
              securely.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {credentials.map((cred) => (
          <div key={cred.station_id} className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                {cred.role === 'admin' ? (
                  <Shield className="w-5 h-5 text-purple-600" />
                ) : cred.role === 'expo' ? (
                  <Eye className="w-5 h-5 text-blue-600" />
                ) : (
                  <UserIcon className="w-5 h-5 text-green-600" />
                )}
                <div>
                  <h3 className="font-semibold text-slate-900">{cred.station_name}</h3>
                  <p className="text-sm text-slate-600 capitalize">{cred.role}</p>
                </div>
              </div>
              <button
                onClick={() => setEditingCredential(cred.station_id)}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <Edit className="w-4 h-4 text-slate-600" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
              {editingCredential === cred.station_id ? (
                <>
                  <div className="text-xs text-slate-600 mb-1">New PIN (4 digits)</div>
                  <input
                    type="password"
                    maxLength={4}
                    pattern="[0-9]*"
                    placeholder="Enter new PIN"
                    className="w-full bg-white px-3 py-2 border border-slate-300 rounded text-center font-mono text-2xl tracking-wider"
                  />
                </>
              ) : (
                <>
                  <div className="text-xs text-slate-600 mb-1">PIN Code</div>
                  <div className="font-mono text-2xl font-bold text-slate-900 tracking-wider">••••</div>
                  <div className="text-xs text-slate-500 mt-2">
                    Last login: {cred.last_login_at ? new Date(cred.last_login_at).toLocaleString() : 'Never'}
                    {' '} | Logins: {cred.login_count || 0}
                  </div>
                </>
              )}
            </div>

            {editingCredential === cred.station_id && (
              <div className="flex gap-2 mt-4">
                <button className="flex-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors flex items-center justify-center gap-2">
                  <Save className="w-4 h-4" />
                  Save
                </button>
                <button
                  onClick={() => setEditingCredential(null)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg transition-colors"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function AnalyticsTab() {
  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold text-slate-900">KDS Analytics</h2>

      {/* Performance Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
          <h3 className="text-sm text-slate-600 mb-2">Average TAT</h3>
          <div className="text-3xl font-bold text-slate-900 mb-1">12m 34s</div>
          <div className="text-sm text-green-600">-2m 15s from yesterday</div>
        </div>
        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
          <h3 className="text-sm text-slate-600 mb-2">Orders Completed</h3>
          <div className="text-3xl font-bold text-slate-900 mb-1">147</div>
          <div className="text-sm text-green-600">+18 from yesterday</div>
        </div>
        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
          <h3 className="text-sm text-slate-600 mb-2">Station Efficiency</h3>
          <div className="text-3xl font-bold text-slate-900 mb-1">94%</div>
          <div className="text-sm text-green-600">+5% from yesterday</div>
        </div>
      </div>

      {/* Station Performance */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
        <h3 className="font-semibold text-slate-900 mb-4">Station Performance</h3>
        <div className="space-y-4">
          {[
            { station: 'Grill', orders: 45, avg: '11m', efficiency: 96 },
            { station: 'Fryer', orders: 38, avg: '13m', efficiency: 92 },
            { station: 'Salad', orders: 32, avg: '8m', efficiency: 98 },
            { station: 'Dessert', orders: 22, avg: '6m', efficiency: 99 },
            { station: 'Drinks', orders: 54, avg: '4m', efficiency: 100 },
          ].map((item) => (
            <div key={item.station} className="flex items-center justify-between">
              <div className="flex-1">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-slate-900">{item.station}</span>
                  <span className="text-sm text-slate-600">
                    {item.orders} orders • {item.avg} avg
                  </span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2">
                  <div
                    className="bg-indigo-600 h-2 rounded-full"
                    style={{ width: `${item.efficiency}%` }}
                  ></div>
                </div>
              </div>
              <span className="ml-4 text-sm font-medium text-indigo-600">{item.efficiency}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CategoryRoutingTab({
  categoryMappings,
  setCategoryMappings,
  stations,
}: {
  categoryMappings: any[];
  setCategoryMappings: (m: any[]) => void;
  stations: any[];
}) {
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ id: string; type: 'success' | 'error'; message: string } | null>(null);

  const availableStations = [
    { value: 'general', label: 'General' },
    ...stations.map((s) => ({ value: s.name?.toLowerCase() || s.id, label: s.name })),
    { value: 'none', label: 'Excluded (none)' },
  ];

  // Deduplicate station options by value
  const uniqueStations = availableStations.filter(
    (s, i, arr) => arr.findIndex((x) => x.value === s.value) === i
  );

  const handleStationChange = async (categoryId: string, newStation: string) => {
    setSavingId(categoryId);
    setFeedback(null);
    try {
      await updateCategoryStation(categoryId, newStation);
      setCategoryMappings(
        categoryMappings.map((m) =>
          m.categoryId === categoryId ? { ...m, station: newStation } : m
        )
      );
      setFeedback({ id: categoryId, type: 'success', message: 'Station updated' });
    } catch (err: any) {
      setFeedback({ id: categoryId, type: 'error', message: err.message || 'Failed to update' });
    } finally {
      setSavingId(null);
      setTimeout(() => setFeedback(null), 3000);
    }
  };

  const handleExcludeToggle = async (categoryId: string, currentStation: string) => {
    const shouldExclude = currentStation !== 'none';
    setSavingId(categoryId);
    setFeedback(null);
    try {
      await excludeCategoryFromKds(categoryId, shouldExclude);
      const newStation = shouldExclude ? 'none' : 'general';
      setCategoryMappings(
        categoryMappings.map((m) =>
          m.categoryId === categoryId ? { ...m, station: newStation } : m
        )
      );
      setFeedback({
        id: categoryId,
        type: 'success',
        message: shouldExclude ? 'Excluded from KDS' : 'Included in KDS',
      });
    } catch (err: any) {
      setFeedback({ id: categoryId, type: 'error', message: err.message || 'Failed to update' });
    } finally {
      setSavingId(null);
      setTimeout(() => setFeedback(null), 3000);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 mb-4">
        <GitBranch className="w-5 h-5 text-slate-600" />
        <h2 className="text-lg font-semibold text-slate-900">Category Routing</h2>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm text-blue-900 font-medium">How Category Routing Works</p>
            <p className="text-sm text-blue-800 mt-1">
              Assign each product category to a kitchen station. All products in that category will be routed to the
              selected station on the KDS. Items excluded from KDS will not appear on kitchen screens and will be
              marked as ready automatically when ordered.
            </p>
          </div>
        </div>
      </div>

      {categoryMappings.length === 0 ? (
        <div className="bg-white rounded-xl p-8 shadow-sm border border-slate-200 text-center">
          <p className="text-slate-500">No categories with products found. Add products to categories first.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-6 py-3 text-sm font-semibold text-slate-700">Category</th>
                <th className="text-left px-6 py-3 text-sm font-semibold text-slate-700">Products</th>
                <th className="text-left px-6 py-3 text-sm font-semibold text-slate-700">Assigned Station</th>
                <th className="text-center px-6 py-3 text-sm font-semibold text-slate-700">Exclude from KDS</th>
                <th className="text-center px-6 py-3 text-sm font-semibold text-slate-700">Status</th>
              </tr>
            </thead>
            <tbody>
              {categoryMappings.map((mapping) => (
                <tr key={mapping.categoryId} className="border-b border-slate-100 last:border-0">
                  <td className="px-6 py-4">
                    <span className="font-medium text-slate-900">{mapping.categoryName}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm text-slate-600">{mapping.productCount} items</span>
                  </td>
                  <td className="px-6 py-4">
                    <select
                      value={mapping.station}
                      onChange={(e) => handleStationChange(mapping.categoryId, e.target.value)}
                      disabled={savingId === mapping.categoryId || mapping.station === 'none'}
                      className={`px-3 py-1.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none ${
                        mapping.station === 'none' ? 'bg-slate-100 text-slate-400' : 'bg-white'
                      }`}
                    >
                      {uniqueStations
                        .filter((s) => s.value !== 'none')
                        .map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                    </select>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mapping.station === 'none'}
                        onChange={() => handleExcludeToggle(mapping.categoryId, mapping.station)}
                        disabled={savingId === mapping.categoryId}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-500"></div>
                    </label>
                  </td>
                  <td className="px-6 py-4 text-center">
                    {savingId === mapping.categoryId && (
                      <span className="text-sm text-slate-500">Saving...</span>
                    )}
                    {feedback?.id === mapping.categoryId && feedback.type === 'success' && (
                      <span className="inline-flex items-center gap-1 text-sm text-green-600">
                        <CheckCircle2 className="w-4 h-4" />
                        {feedback.message}
                      </span>
                    )}
                    {feedback?.id === mapping.categoryId && feedback.type === 'error' && (
                      <span className="inline-flex items-center gap-1 text-sm text-red-600">
                        <XCircle className="w-4 h-4" />
                        {feedback.message}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function SettingsTab() {
  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold text-slate-900">KDS Settings</h2>

      {/* Display Settings */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
        <h3 className="font-semibold text-slate-900 mb-4">Display Settings</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-slate-900">Default TAT Target</div>
              <div className="text-sm text-slate-600">Target turnaround time for orders</div>
            </div>
            <input
              type="number"
              defaultValue={15}
              className="w-20 px-3 py-2 border border-slate-300 rounded-lg text-center"
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-slate-900">Auto-scroll Speed (TV Mode)</div>
              <div className="text-sm text-slate-600">Seconds per page</div>
            </div>
            <input
              type="number"
              defaultValue={8}
              className="w-20 px-3 py-2 border border-slate-300 rounded-lg text-center"
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-slate-900">Voice Announcements</div>
              <div className="text-sm text-slate-600">Enable audio alerts for new orders</div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" defaultChecked className="sr-only peer" />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
            </label>
          </div>
        </div>
      </div>

      {/* Notification Settings */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
        <h3 className="font-semibold text-slate-900 mb-4">Notification Settings</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-slate-900">Overdue Order Alerts</div>
              <div className="text-sm text-slate-600">Alert when orders exceed TAT</div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" defaultChecked className="sr-only peer" />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
            </label>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-slate-900">Rush Order Notifications</div>
              <div className="text-sm text-slate-600">Special alerts for priority orders</div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" defaultChecked className="sr-only peer" />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
