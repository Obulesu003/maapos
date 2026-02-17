'use client';

import { useState } from 'react';
import { type KhataCustomer } from './KhataCustomerList';
import { supabase } from '../../../lib/supabaseClient';

interface AddEditCustomerDialogProps {
  customer?: KhataCustomer | null;
  outletId: string;
  onClose: () => void;
  onSaved: () => void;
}

export default function AddEditCustomerDialog({
  customer,
  outletId,
  onClose,
  onSaved,
}: AddEditCustomerDialogProps) {
  const isEdit = !!customer;

  const [name, setName] = useState(customer?.customer_name || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [creditLimit, setCreditLimit] = useState(
    customer?.credit_limit != null ? customer.credit_limit.toString() : '5000'
  );
  const [creditEnabled, setCreditEnabled] = useState(customer?.credit_enabled ?? false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function validate(): string | null {
    if (!name.trim()) return 'Name is required';
    if (!/^\d{10}$/.test(phone.trim())) return 'Phone must be exactly 10 digits';
    const numLimit = parseFloat(creditLimit);
    if (isNaN(numLimit) || numLimit < 0) return 'Credit limit must be a non-negative number';
    return null;
  }

  async function handleSave() {
    setError('');
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const numLimit = parseFloat(creditLimit) || 0;

      if (isEdit && customer) {
        // UPDATE
        const { error: updateErr } = await supabase
          .from('customers')
          .update({
            name: name.trim(),
            phone: phone.trim(),
            credit_limit: numLimit,
            credit_enabled: creditEnabled,
          })
          .eq('id', customer.customer_id)
          .eq('outlet_id', outletId);

        if (updateErr) {
          setError(updateErr.message || 'Failed to update customer');
          return;
        }
      } else {
        // INSERT
        const { error: insertErr } = await supabase.from('customers').insert({
          outlet_id: outletId,
          name: name.trim(),
          phone: phone.trim(),
          credit_limit: numLimit,
          credit_enabled: creditEnabled,
        });

        if (insertErr) {
          if (insertErr.message?.includes('duplicate') || insertErr.message?.includes('unique')) {
            setError('A customer with this phone number already exists');
          } else {
            setError(insertErr.message || 'Failed to add customer');
          }
          return;
        }
      }

      onSaved();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeactivate() {
    if (!customer) return;
    if (!confirm(`Deactivate ${customer.customer_name}? This will hide them from the customer list.`)) {
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateErr } = await supabase
        .from('customers')
        .update({ is_active: false })
        .eq('id', customer.customer_id)
        .eq('outlet_id', outletId);

      if (updateErr) {
        setError(updateErr.message || 'Failed to deactivate customer');
        return;
      }
      onSaved();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-slate-900 rounded-2xl w-full max-w-md border border-white/10 shadow-2xl">
        {/* Header */}
        <div className="p-4 border-b border-white/10">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-lg font-bold text-white">
              {isEdit ? 'Edit Customer' : 'Add Customer'}
            </h2>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white transition-colors text-xl leading-none"
            >
              &times;
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4">
          {/* Name */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">
              Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Customer name"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-2.5 text-white text-sm placeholder-slate-500 focus:ring-2 focus:ring-indigo-500 outline-none"
              autoFocus
            />
          </div>

          {/* Phone */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">
              Phone (10 digits)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="9876543210"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-2.5 text-white text-sm placeholder-slate-500 focus:ring-2 focus:ring-indigo-500 outline-none"
              maxLength={10}
            />
          </div>

          {/* Credit Limit */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">
              Credit Limit
            </label>
            <input
              type="number"
              value={creditLimit}
              onChange={(e) => setCreditLimit(e.target.value)}
              placeholder="5000"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-2.5 text-white text-sm placeholder-slate-500 focus:ring-2 focus:ring-indigo-500 outline-none"
              min={0}
            />
          </div>

          {/* Credit Enabled Toggle */}
          <div className="flex items-center justify-between">
            <label className="text-sm text-slate-300">Credit Enabled</label>
            <button
              type="button"
              onClick={() => setCreditEnabled(!creditEnabled)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                creditEnabled ? 'bg-indigo-600' : 'bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                  creditEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Error */}
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-center">
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="p-4 border-t border-slate-800 space-y-2">
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="flex-1 py-3 bg-slate-800 rounded-lg text-white font-medium hover:bg-slate-700 transition-colors"
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={submitting}
              className="flex-1 py-3 bg-indigo-600 rounded-lg text-white font-medium hover:bg-indigo-500 disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Saving...' : isEdit ? 'Update' : 'Add Customer'}
            </button>
          </div>

          {isEdit && (
            <button
              onClick={handleDeactivate}
              disabled={submitting}
              className="w-full py-2.5 bg-red-600/10 border border-red-500/20 rounded-lg text-red-400 text-sm font-medium hover:bg-red-600/20 disabled:opacity-50 transition-colors"
            >
              Deactivate Customer
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
