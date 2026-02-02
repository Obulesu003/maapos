'use client';

import { useState } from 'react';
import PinDialog from './PinDialog';
import { verifyPin } from '../../lib/api';

interface ManagerOverrideDialogProps {
  action: string;
  reason?: string;
  onApprove: (managerId: string) => void;
  onClose: () => void;
}

export default function ManagerOverrideDialog({ 
  action, 
  reason,
  onApprove, 
  onClose 
}: ManagerOverrideDialogProps) {
  const [showPinDialog, setShowPinDialog] = useState(false);
  const [selectedManager, setSelectedManager] = useState<string | null>(null);

  // Mock manager list - would come from API
  const managers = [
    { id: '1', name: 'John Manager', role: 'Manager' },
    { id: '2', name: 'Jane Admin', role: 'Admin' },
    { id: '3', name: 'Mike Supervisor', role: 'Manager' },
  ];

  function handleManagerSelect(managerId: string) {
    setSelectedManager(managerId);
    setShowPinDialog(true);
  }

  async function handlePinVerify(pin: string): Promise<boolean> {
    try {
      const result = await verifyPin(pin, action);
      return result.success;
    } catch {
      // For demo, accept any 4-digit PIN
      return pin.length === 4;
    }
  }

  function handlePinSuccess() {
    if (selectedManager) {
      onApprove(selectedManager);
    }
  }

  if (showPinDialog) {
    return (
      <PinDialog
        title="Manager PIN"
        message={`Enter PIN to authorize: ${action}`}
        onVerify={handlePinVerify}
        onClose={() => setShowPinDialog(false)}
        onSuccess={handlePinSuccess}
      />
    );
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-slate-800 shadow-xl">
        {/* Header */}
        <div className="p-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center">
              <span className="text-xl">🔐</span>
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Manager Override Required</h2>
              <p className="text-sm text-slate-400">This action requires manager authorization</p>
            </div>
          </div>
        </div>

        {/* Action Info */}
        <div className="p-4 border-b border-slate-800">
          <div className="bg-slate-800 rounded-lg p-3">
            <p className="text-sm text-slate-400">Action Requested</p>
            <p className="text-white font-medium">{action}</p>
            {reason && (
              <p className="text-sm text-slate-500 mt-1">{reason}</p>
            )}
          </div>
        </div>

        {/* Manager Selection */}
        <div className="p-4">
          <p className="text-sm text-slate-400 mb-3">Select authorizing manager:</p>
          <div className="space-y-2">
            {managers.map(manager => (
              <button
                key={manager.id}
                onClick={() => handleManagerSelect(manager.id)}
                className="w-full p-3 bg-slate-800 rounded-lg flex items-center justify-between hover:bg-slate-700 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-indigo-500/20 flex items-center justify-center">
                    <span className="font-bold text-indigo-400">
                      {manager.name.charAt(0)}
                    </span>
                  </div>
                  <div className="text-left">
                    <p className="text-white font-medium">{manager.name}</p>
                    <p className="text-xs text-slate-500">{manager.role}</p>
                  </div>
                </div>
                <span className="text-slate-400">→</span>
              </button>
            ))}
          </div>
        </div>

        {/* Cancel Button */}
        <div className="p-4 border-t border-slate-800">
          <button
            onClick={onClose}
            className="w-full py-3 bg-slate-800 rounded-lg text-white font-medium hover:bg-slate-700"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
