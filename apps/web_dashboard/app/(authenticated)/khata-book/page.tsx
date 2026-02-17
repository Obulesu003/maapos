'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../../lib/supabaseClient';
import KhataSummaryCards from './components/KhataSummaryCards';
import KhataCustomerList, {
  type KhataCustomer,
} from './components/KhataCustomerList';
import KhataLedgerDialog from './components/KhataLedgerDialog';
import RecordPaymentDialog from './components/RecordPaymentDialog';

type Tab = 'all' | 'overdue';

interface DashboardStats {
  total_outstanding: number;
  borrower_count: number;
  overdue_count: number;
}

export default function KhataBookPage() {
  const [stats, setStats] = useState<DashboardStats>({
    total_outstanding: 0,
    borrower_count: 0,
    overdue_count: 0,
  });
  const [customers, setCustomers] = useState<KhataCustomer[]>([]);
  const [overdueCustomers, setOverdueCustomers] = useState<KhataCustomer[]>([]);
  const [tab, setTab] = useState<Tab>('all');
  const [loading, setLoading] = useState(true);
  const [outletId, setOutletId] = useState<string>('');
  const loadAllTimeoutRef = useRef<ReturnType<typeof setTimeout>>();

  // Dialog state
  const [selectedCustomer, setSelectedCustomer] =
    useState<KhataCustomer | null>(null);
  const [paymentCustomer, setPaymentCustomer] =
    useState<KhataCustomer | null>(null);
  const [creditLimitCustomer, setCreditLimitCustomer] =
    useState<KhataCustomer | null>(null);

  const getToken = useCallback(() => {
    return localStorage.getItem('maa_token');
  }, []);

  const khataHeaders = useCallback(() => {
    const token = getToken();
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
    };
  }, [getToken]);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/khata?action=dashboard`,
        { headers: khataHeaders() }
      );
      const json = await res.json();
      if (json.data) setStats(json.data);
    } catch (err) {
      console.error('Failed to fetch dashboard:', err);
    }
  }, [khataHeaders]);

  const fetchCustomers = useCallback(async () => {
    try {
      // days=0 returns ALL customers with any outstanding balance (threshold=0 means any borrow age qualifies)
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/khata?action=overdue&days=0`,
        { headers: khataHeaders() }
      );
      const json = await res.json();
      // Map API field 'outstanding' to frontend field 'outstanding_balance'
      const mapped = (json.data || []).map((c: any) => ({
        ...c,
        outstanding_balance: c.outstanding_balance ?? c.outstanding ?? 0,
      }));
      setCustomers(mapped);
    } catch (err) {
      console.error('Failed to fetch customers:', err);
    }
  }, [khataHeaders]);

  const fetchOverdue = useCallback(async () => {
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/khata?action=overdue&days=7`,
        { headers: khataHeaders() }
      );
      const json = await res.json();
      // Map API field 'outstanding' to frontend field 'outstanding_balance'
      const mapped = (json.data || []).map((c: any) => ({
        ...c,
        outstanding_balance: c.outstanding_balance ?? c.outstanding ?? 0,
      }));
      setOverdueCustomers(mapped);
    } catch (err) {
      console.error('Failed to fetch overdue:', err);
    }
  }, [khataHeaders]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchDashboard(), fetchCustomers(), fetchOverdue()]);
    setLoading(false);
  }, [fetchDashboard, fetchCustomers, fetchOverdue]);

  useEffect(() => {
    const userStr = localStorage.getItem('maa_user');
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        setOutletId(user.outletId || '');
      } catch {}
    }
  }, []);

  useEffect(() => {
    loadAll();

    if (!outletId) return; // Don't subscribe without outlet filter

    // Realtime: auto-refresh when khata_entries change (borrow/payment from any device)
    const channel = supabase
      .channel('khata-realtime')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'khata_entries',
        filter: `outlet_id=eq.${outletId}`,
      }, () => {
        // Debounce: batch rapid inserts into a single reload
        clearTimeout(loadAllTimeoutRef.current);
        loadAllTimeoutRef.current = setTimeout(loadAll, 500);
      })
      .subscribe();

    return () => {
      clearTimeout(loadAllTimeoutRef.current);
      supabase.removeChannel(channel);
    };
  }, [loadAll, outletId]);

  async function handleSendReminder(customer: KhataCustomer) {
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/khata`,
        {
          method: 'POST',
          headers: khataHeaders(),
          body: JSON.stringify({
            action: 'send-reminder',
            customer_id: customer.customer_id,
          }),
        }
      );
      const json = await res.json();
      if (res.ok) {
        alert(`Reminder sent to ${customer.customer_name}`);
      } else {
        alert(json.error || 'Failed to send reminder');
      }
    } catch (err) {
      console.error('Send reminder error:', err);
      alert('Failed to send reminder');
    }
  }

  async function handleSetCreditLimit(customer: KhataCustomer) {
    const limitStr = prompt(
      `Set credit limit for ${customer.customer_name} (current outstanding: ₹${customer.outstanding_balance})`,
      '5000'
    );
    if (!limitStr) return;
    const limit = parseFloat(limitStr);
    if (isNaN(limit) || limit < 0) {
      alert('Invalid credit limit');
      return;
    }

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/khata`,
        {
          method: 'POST',
          headers: khataHeaders(),
          body: JSON.stringify({
            action: 'set-credit-limit',
            customer_id: customer.customer_id,
            credit_limit: limit,
            credit_enabled: true,
          }),
        }
      );
      const json = await res.json();
      if (res.ok) {
        alert(`Credit limit set to ₹${limit} for ${customer.customer_name}`);
      } else {
        alert(json.error || 'Failed to set credit limit');
      }
    } catch (err) {
      console.error('Set credit limit error:', err);
      alert('Failed to set credit limit');
    }
  }

  const displayedCustomers = tab === 'overdue' ? overdueCustomers : customers;

  const tabs: { id: Tab; label: string }[] = [
    { id: 'all', label: 'All Customers' },
    { id: 'overdue', label: 'Overdue' },
  ];

  return (
    <div className="min-h-screen bg-slate-900 p-4 md:p-6">
      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Khata Book</h1>
        <p className="text-slate-400 text-sm mt-1">
          Track customer credit, outstanding balances, and payments
        </p>
      </div>

      {/* Summary Cards */}
      <div className="mb-6">
        <KhataSummaryCards
          totalOutstanding={stats.total_outstanding}
          borrowerCount={stats.borrower_count}
          overdueCount={stats.overdue_count}
          loading={loading}
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-4 bg-slate-800/50 rounded-lg p-1 w-fit">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
              tab === t.id
                ? 'bg-indigo-600 text-white shadow-lg'
                : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Customer List */}
      <KhataCustomerList
        customers={displayedCustomers}
        loading={loading}
        onSelectCustomer={setSelectedCustomer}
        onRecordPayment={setPaymentCustomer}
        onSetLimit={handleSetCreditLimit}
        onSendReminder={handleSendReminder}
      />

      {/* Ledger Dialog */}
      {selectedCustomer && (
        <KhataLedgerDialog
          customerId={selectedCustomer.customer_id}
          customerName={selectedCustomer.customer_name}
          phone={selectedCustomer.phone}
          outstanding={selectedCustomer.outstanding_balance}
          onClose={() => setSelectedCustomer(null)}
        />
      )}

      {/* Payment Dialog */}
      {paymentCustomer && (
        <RecordPaymentDialog
          customerId={paymentCustomer.customer_id}
          customerName={paymentCustomer.customer_name}
          outstanding={paymentCustomer.outstanding_balance}
          onClose={() => setPaymentCustomer(null)}
          onSuccess={() => {
            setPaymentCustomer(null);
            loadAll();
          }}
        />
      )}
    </div>
  );
}
