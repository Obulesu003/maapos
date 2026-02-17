'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import {
  LayoutDashboard,
  Users,
  BookOpen,
  Bell,
  Settings,
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import KhataCustomerList, {
  type KhataCustomer,
} from './components/KhataCustomerList';
import KhataLedgerDialog from './components/KhataLedgerDialog';
import RecordPaymentDialog from './components/RecordPaymentDialog';
import DashboardTab from './components/DashboardTab';
import CustomersTab from './components/CustomersTab';
import LedgerTab from './components/LedgerTab';
import RemindersTab from './components/RemindersTab';
import SettingsTab from './components/SettingsTab';
import {
  fetchDashboardStats,
  fetchAllCustomers,
  fetchOverdueCustomers,
  fetchAgingData,
  fetchPaginatedLedger,
  fetchTopBorrowers,
  sendReminder,
  setCreditLimit,
  type KhataDashboardStats,
  type KhataAgingBucket,
  type KhataTopBorrower,
  type KhataLedgerEntry,
} from './khata-api';

type Tab = 'dashboard' | 'customers' | 'ledger' | 'reminders' | 'settings';

const tabs: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'ledger',    label: 'Ledger',    icon: BookOpen },
  { id: 'reminders', label: 'Reminders', icon: Bell },
  { id: 'settings',  label: 'Settings',  icon: Settings },
];

export default function KhataBookPage() {
  const [tab, setTab] = useState<Tab>('dashboard');
  const [loading, setLoading] = useState(true);
  const [outletId, setOutletId] = useState<string>('');
  const loadAllTimeoutRef = useRef<ReturnType<typeof setTimeout>>();

  // Shared state
  const [stats, setStats] = useState<KhataDashboardStats>({
    total_outstanding: 0,
    borrower_count: 0,
    overdue_count: 0,
  });
  const [customers, setCustomers] = useState<KhataCustomer[]>([]);
  const [overdueCustomers, setOverdueCustomers] = useState<KhataCustomer[]>([]);
  const [aging, setAging] = useState<KhataAgingBucket[]>([]);
  const [topBorrowers, setTopBorrowers] = useState<KhataTopBorrower[]>([]);
  const [recentEntries, setRecentEntries] = useState<KhataLedgerEntry[]>([]);

  // Dialog state
  const [selectedCustomer, setSelectedCustomer] =
    useState<KhataCustomer | null>(null);
  const [paymentCustomer, setPaymentCustomer] =
    useState<KhataCustomer | null>(null);

  // Read outletId from localStorage
  useEffect(() => {
    const userStr = localStorage.getItem('maa_user');
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        setOutletId(user.outletId || '');
      } catch { /* ignore */ }
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const oid = outletId;
    try {
      const [statsRes, allCust, overdueCust, agingRes, topRes, recentRes] =
        await Promise.all([
          fetchDashboardStats(oid),
          fetchAllCustomers(oid),
          fetchOverdueCustomers(oid, 7),
          oid ? fetchAgingData(oid) : Promise.resolve([]),
          oid ? fetchTopBorrowers(oid, 5) : Promise.resolve([]),
          oid
            ? fetchPaginatedLedger(oid, { limit: 10 })
            : Promise.resolve({ entries: [], totalCount: 0 }),
        ]);
      setStats(statsRes);
      setCustomers(allCust);
      setOverdueCustomers(overdueCust);
      setAging(agingRes);
      setTopBorrowers(topRes);
      setRecentEntries(recentRes.entries);
    } catch (err) {
      console.error('Failed to load khata data:', err);
    } finally {
      setLoading(false);
    }
  }, [outletId]);

  useEffect(() => {
    loadAll();

    if (!outletId) return;

    // Realtime: auto-refresh when khata_entries change
    const channel = supabase
      .channel('khata-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'khata_entries',
          filter: `outlet_id=eq.${outletId}`,
        },
        () => {
          clearTimeout(loadAllTimeoutRef.current);
          loadAllTimeoutRef.current = setTimeout(loadAll, 500);
        },
      )
      .subscribe();

    // Realtime: auto-refresh when customers are added/updated
    const customerChannel = supabase
      .channel('khata-customers-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'customers',
          filter: `outlet_id=eq.${outletId}`,
        },
        () => {
          clearTimeout(loadAllTimeoutRef.current);
          loadAllTimeoutRef.current = setTimeout(loadAll, 500);
        },
      )
      .subscribe();

    return () => {
      clearTimeout(loadAllTimeoutRef.current);
      supabase.removeChannel(channel);
      supabase.removeChannel(customerChannel);
    };
  }, [loadAll, outletId]);

  // ── Handlers (Customers tab) ─────────────────────────────────────

  async function handleSendReminder(customer: KhataCustomer) {
    try {
      await sendReminder(outletId, customer.customer_id);
      alert(`Reminder sent to ${customer.customer_name}`);
    } catch (err: any) {
      console.error('Send reminder error:', err);
      alert(err?.message || 'Failed to send reminder');
    }
  }

  async function handleSetCreditLimit(customer: KhataCustomer) {
    const limitStr = prompt(
      `Set credit limit for ${customer.customer_name} (current outstanding: ₹${customer.outstanding_balance})`,
      '5000',
    );
    if (!limitStr) return;
    const limit = parseFloat(limitStr);
    if (isNaN(limit) || limit < 0) {
      alert('Invalid credit limit');
      return;
    }
    try {
      await setCreditLimit(outletId, customer.customer_id, limit, true);
      alert(`Credit limit set to ₹${limit} for ${customer.customer_name}`);
    } catch (err: any) {
      console.error('Set credit limit error:', err);
      alert(err?.message || 'Failed to set credit limit');
    }
  }

  // ── Tab content ──────────────────────────────────────────────────

  function renderTabContent() {
    switch (tab) {
      case 'dashboard':
        return (
          <DashboardTab
            stats={stats}
            aging={aging}
            topBorrowers={topBorrowers}
            recentEntries={recentEntries}
            loading={loading}
          />
        );
      case 'customers':
        return (
          <CustomersTab
            customers={customers}
            outletId={outletId}
            onRefresh={loadAll}
          />
        );
      case 'ledger':
        return (
          <LedgerTab
            outletId={outletId}
            customers={customers}
          />
        );
      case 'reminders':
        return (
          <RemindersTab outletId={outletId} />
        );
      case 'settings':
        return (
          <SettingsTab outletId={outletId} />
        );
      default:
        return null;
    }
  }

  return (
    <div className="min-h-screen bg-slate-900 p-4 md:p-6">
      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Khata Book</h1>
        <p className="text-slate-400 text-sm mt-1">
          Track customer credit, outstanding balances, and payments
        </p>
      </div>

      {/* Tab Bar */}
      <div className="flex gap-1 mb-6 bg-slate-800/50 rounded-lg p-1 w-fit overflow-x-auto">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium transition-all whitespace-nowrap ${
                tab === t.id
                  ? 'bg-indigo-600 text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      {renderTabContent()}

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
