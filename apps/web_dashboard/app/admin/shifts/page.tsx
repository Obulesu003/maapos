'use client';

import { useState, useEffect } from 'react';
import { getActiveShift, openShift, closeShift, Shift } from '../../lib/api';

export default function ShiftsPage() {
  const [activeShift, setActiveShift] = useState<Shift | null>(null);
  const [shiftHistory, setShiftHistory] = useState<Shift[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showOpenDialog, setShowOpenDialog] = useState(false);
  const [showCloseDialog, setShowCloseDialog] = useState(false);
  const [openingCash, setOpeningCash] = useState('');
  const [closingCash, setClosingCash] = useState('');

  useEffect(() => {
    loadShiftData();
  }, []);

  async function loadShiftData() {
    try {
      setIsLoading(true);
      const userStr = localStorage.getItem('maa_user');
      const user = userStr ? JSON.parse(userStr) : null;
      
      if (user?.outletId) {
        const shift = await getActiveShift(user.outletId);
        setActiveShift(shift);
      }
      
      // Mock history for demo
      setShiftHistory([
        {
          id: '1',
          staffId: '1',
          staffName: 'John Manager',
          outletId: '1',
          openedAt: new Date(Date.now() - 24 * 60 * 60000).toISOString(),
          closedAt: new Date(Date.now() - 16 * 60 * 60000).toISOString(),
          openingCash: 5000,
          closingCash: 12500,
          status: 'closed'
        },
        {
          id: '2',
          staffId: '2',
          staffName: 'Jane Captain',
          outletId: '1',
          openedAt: new Date(Date.now() - 48 * 60 * 60000).toISOString(),
          closedAt: new Date(Date.now() - 40 * 60 * 60000).toISOString(),
          openingCash: 5000,
          closingCash: 15200,
          status: 'closed'
        },
      ]);
    } catch (error) {
      console.error('Failed to load shift data:', error);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleOpenShift() {
    try {
      const userStr = localStorage.getItem('maa_user');
      const user = userStr ? JSON.parse(userStr) : null;
      
      const shift = await openShift({
        outletId: user?.outletId || '',
        staffId: user?.id || '',
        openingCash: parseFloat(openingCash)
      });
      
      setActiveShift(shift);
      setShowOpenDialog(false);
      setOpeningCash('');
    } catch (error) {
      console.error('Failed to open shift:', error);
    }
  }

  async function handleCloseShift() {
    if (!activeShift) return;
    
    try {
      await closeShift(activeShift.id, parseFloat(closingCash));
      setActiveShift(null);
      setShowCloseDialog(false);
      setClosingCash('');
      loadShiftData();
    } catch (error) {
      console.error('Failed to close shift:', error);
    }
  }

  function formatTime(dateStr: string) {
    return new Date(dateStr).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function getShiftDuration(openedAt: string, closedAt?: string) {
    const start = new Date(openedAt);
    const end = closedAt ? new Date(closedAt) : new Date();
    const diffHours = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60));
    const diffMins = Math.floor(((end.getTime() - start.getTime()) % (1000 * 60 * 60)) / (1000 * 60));
    return `${diffHours}h ${diffMins}m`;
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
          <h1 className="text-3xl font-bold text-white">Shift Management</h1>
          <p className="text-slate-400 mt-1">
            {activeShift ? 'Shift is currently active' : 'No active shift'}
          </p>
        </div>
      </div>

      {/* Active Shift Card */}
      <div className="mb-8">
        {activeShift ? (
          <div className="bg-emerald-500/20 border border-emerald-500/50 rounded-xl p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-emerald-500/30 flex items-center justify-center">
                  <span className="text-3xl">🟢</span>
                </div>
                <div>
                  <h2 className="text-xl font-bold text-emerald-400">Active Shift</h2>
                  <p className="text-emerald-300">{activeShift.staffName}</p>
                  <p className="text-sm text-emerald-400/70">
                    Opened: {formatTime(activeShift.openedAt)} ({getShiftDuration(activeShift.openedAt)})
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-slate-400 text-sm">Opening Cash</p>
                <p className="text-2xl font-bold text-white">₹{activeShift.openingCash.toLocaleString()}</p>
                <button
                  onClick={() => setShowCloseDialog(true)}
                  className="mt-4 px-6 py-2 bg-red-600 rounded-lg text-white font-medium hover:bg-red-500"
                >
                  Close Shift
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center">
                  <span className="text-3xl">🔴</span>
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-400">No Active Shift</h2>
                  <p className="text-slate-500">Open a shift to start taking orders</p>
                </div>
              </div>
              <button
                onClick={() => setShowOpenDialog(true)}
                className="px-6 py-3 bg-emerald-600 rounded-lg text-white font-medium hover:bg-emerald-500"
              >
                Open Shift
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Shift History */}
      <h2 className="text-xl font-bold text-white mb-4">Shift History</h2>
      <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
        <table className="w-full">
          <thead className="bg-slate-800">
            <tr>
              <th className="text-left p-4 text-slate-400 font-medium">Staff</th>
              <th className="text-left p-4 text-slate-400 font-medium">Opened</th>
              <th className="text-left p-4 text-slate-400 font-medium">Closed</th>
              <th className="text-left p-4 text-slate-400 font-medium">Duration</th>
              <th className="text-left p-4 text-slate-400 font-medium">Opening</th>
              <th className="text-left p-4 text-slate-400 font-medium">Closing</th>
              <th className="text-left p-4 text-slate-400 font-medium">Difference</th>
            </tr>
          </thead>
          <tbody>
            {shiftHistory.map(shift => {
              const diff = (shift.closingCash || 0) - shift.openingCash;
              return (
                <tr key={shift.id} className="border-t border-slate-800">
                  <td className="p-4 text-white">{shift.staffName}</td>
                  <td className="p-4 text-slate-400">{formatTime(shift.openedAt)}</td>
                  <td className="p-4 text-slate-400">{shift.closedAt ? formatTime(shift.closedAt) : '-'}</td>
                  <td className="p-4 text-slate-400">{getShiftDuration(shift.openedAt, shift.closedAt)}</td>
                  <td className="p-4 text-white">₹{shift.openingCash.toLocaleString()}</td>
                  <td className="p-4 text-white">₹{(shift.closingCash || 0).toLocaleString()}</td>
                  <td className={`p-4 font-bold ${diff >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {diff >= 0 ? '+' : ''}₹{diff.toLocaleString()}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Open Shift Dialog */}
      {showOpenDialog && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-slate-800">
            <div className="p-4 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white">Open New Shift</h2>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-sm text-slate-400 mb-1">Opening Cash (₹)</label>
                <input
                  type="number"
                  value={openingCash}
                  onChange={(e) => setOpeningCash(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-white text-lg"
                  placeholder="5000"
                />
              </div>
            </div>
            <div className="p-4 border-t border-slate-800 flex gap-2">
              <button onClick={() => setShowOpenDialog(false)} className="flex-1 py-2 bg-slate-800 rounded-lg text-white">
                Cancel
              </button>
              <button onClick={handleOpenShift} disabled={!openingCash} className="flex-1 py-2 bg-emerald-600 rounded-lg text-white disabled:opacity-50">
                Open Shift
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Close Shift Dialog */}
      {showCloseDialog && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-slate-800">
            <div className="p-4 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white">Close Shift</h2>
            </div>
            <div className="p-4 space-y-4">
              <div className="bg-slate-800 rounded-lg p-3">
                <p className="text-slate-400 text-sm">Opening Cash</p>
                <p className="text-xl font-bold text-white">₹{activeShift?.openingCash.toLocaleString()}</p>
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Closing Cash (₹)</label>
                <input
                  type="number"
                  value={closingCash}
                  onChange={(e) => setClosingCash(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-white text-lg"
                  placeholder="Enter closing cash"
                />
              </div>
            </div>
            <div className="p-4 border-t border-slate-800 flex gap-2">
              <button onClick={() => setShowCloseDialog(false)} className="flex-1 py-2 bg-slate-800 rounded-lg text-white">
                Cancel
              </button>
              <button onClick={handleCloseShift} disabled={!closingCash} className="flex-1 py-2 bg-red-600 rounded-lg text-white disabled:opacity-50">
                Close Shift
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
