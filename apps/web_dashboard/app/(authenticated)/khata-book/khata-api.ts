import { supabase } from '../../lib/supabaseClient';
import type { KhataCustomer } from './components/KhataCustomerList';

// ── Types ──────────────────────────────────────────────────────────

export interface KhataDashboardStats {
  total_outstanding: number;
  borrower_count: number;
  overdue_count: number;
}

export interface KhataAgingBucket {
  label: string;
  customerCount: number;
  totalAmount: number;
}

export interface KhataLedgerEntry {
  id: string;
  customerId: string;
  customerName: string;
  type: string;
  amount: number;
  balanceAfter: number;
  paymentMethod: string;
  notes: string;
  createdAt: string;
}

export interface KhataTopBorrower {
  customerId: string;
  customerName: string;
  phone: string;
  outstandingAmount: number;
}

export interface LedgerFilters {
  customerId?: string;
  type?: string;
  dateFrom?: string;
  dateTo?: string;
  offset?: number;
  limit?: number;
}

// ── Helpers ────────────────────────────────────────────────────────

function getToken(): string {
  return localStorage.getItem('maa_token') || '';
}

function khataHeaders(): Record<string, string> {
  return {
    Authorization: `Bearer ${getToken()}`,
    'Content-Type': 'application/json',
    apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
  };
}

const EDGE_URL = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/khata`;

async function edgeGet(params: Record<string, string>): Promise<any> {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${EDGE_URL}?${qs}`, { headers: khataHeaders() });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || json.message || 'Edge function error');
  return json;
}

async function edgePost(body: Record<string, any>): Promise<any> {
  const res = await fetch(EDGE_URL, {
    method: 'POST',
    headers: khataHeaders(),
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || json.message || 'Edge function error');
  return json;
}

// ── Edge-function-backed fetchers ──────────────────────────────────

export async function fetchDashboardStats(
  _outletId: string,
): Promise<KhataDashboardStats> {
  const json = await edgeGet({ action: 'dashboard' });
  return (
    json.data || { total_outstanding: 0, borrower_count: 0, overdue_count: 0 }
  );
}

export async function fetchOverdueCustomers(
  _outletId: string,
  days: number,
): Promise<KhataCustomer[]> {
  const json = await edgeGet({ action: 'overdue', days: String(days) });
  return (json.data || []).map((c: any) => ({
    ...c,
    outstanding_balance: c.outstanding_balance ?? c.outstanding ?? 0,
  }));
}

export async function fetchAllCustomers(
  _outletId: string,
): Promise<KhataCustomer[]> {
  const json = await edgeGet({ action: 'customers' });
  return (json.data || []).map((c: any) => ({
    customer_id: c.customer_id,
    customer_name: c.customer_name,
    phone: c.phone,
    outstanding_balance: c.outstanding_balance ?? 0,
    credit_limit: c.credit_limit,
    credit_enabled: c.credit_enabled,
    last_borrow_date: c.last_borrow_date,
  }));
}

export async function fetchCustomerLedger(
  _outletId: string,
  customerId: string,
): Promise<any> {
  const json = await edgeGet({ action: 'ledger', customer_id: customerId });
  return json.data || [];
}

export async function recordPayment(
  _outletId: string,
  customerId: string,
  amount: number,
  method: string,
  notes?: string,
): Promise<any> {
  return edgePost({
    action: 'record-payment',
    customer_id: customerId,
    amount,
    payment_method: method,
    notes: notes || undefined,
  });
}

export async function recordWaiver(
  _outletId: string,
  customerId: string,
  amount: number,
  notes?: string,
): Promise<any> {
  return edgePost({
    action: 'waive',
    customer_id: customerId,
    amount,
    notes: notes || undefined,
  });
}

export async function setCreditLimit(
  _outletId: string,
  customerId: string,
  limit: number,
  enabled: boolean,
): Promise<any> {
  return edgePost({
    action: 'set-credit-limit',
    customer_id: customerId,
    credit_limit: limit,
    credit_enabled: enabled,
  });
}

export async function sendReminder(
  _outletId: string,
  customerId: string,
): Promise<any> {
  return edgePost({
    action: 'send-reminder',
    customer_id: customerId,
  });
}

export async function fetchReminderSchedules(
  _outletId: string,
): Promise<any[]> {
  const json = await edgeGet({ action: 'reminder-schedules' });
  return json.data || [];
}

export async function setReminderSchedule(
  _outletId: string,
  days: number,
  template: string,
  isActive: boolean,
): Promise<any> {
  return edgePost({
    action: 'set-reminder-schedule',
    days_after_borrow: days,
    template_name: template,
    is_active: isActive,
  });
}

export async function fetchMessageLogs(
  _outletId: string,
  customerId?: string,
): Promise<any[]> {
  const params: Record<string, string> = { action: 'message-logs' };
  if (customerId) params.customer_id = customerId;
  const json = await edgeGet(params);
  return json.data || [];
}

// ── RPC-backed fetchers (new database functions) ───────────────────

export async function fetchAgingData(
  outletId: string,
): Promise<KhataAgingBucket[]> {
  const { data, error } = await supabase.rpc('get_khata_aging', {
    p_outlet_id: outletId,
  });
  if (error) {
    console.error('fetchAgingData error:', error);
    return [];
  }
  // Map snake_case DB response to camelCase
  return ((data as any[]) || []).map((b: any) => ({
    label: b.label,
    customerCount: b.customer_count,
    totalAmount: b.total_amount,
  }));
}

export async function fetchPaginatedLedger(
  outletId: string,
  filters: LedgerFilters = {},
): Promise<{ entries: KhataLedgerEntry[]; totalCount: number }> {
  const { data, error } = await supabase.rpc('get_khata_ledger_paginated', {
    p_outlet_id: outletId,
    p_customer_id: filters.customerId || null,
    p_type: filters.type || null,
    p_date_from: filters.dateFrom || null,
    p_date_to: filters.dateTo || null,
    p_offset: filters.offset ?? 0,
    p_limit: filters.limit ?? 20,
  });
  if (error) {
    console.error('fetchPaginatedLedger error:', error);
    return { entries: [], totalCount: 0 };
  }
  const result = data as any;
  const entries = ((result?.entries as any[]) || []).map((e: any) => ({
    id: e.id,
    customerId: e.customer_id,
    customerName: e.customer_name,
    type: e.type,
    amount: e.amount,
    balanceAfter: e.balance_after,
    paymentMethod: e.payment_method || '',
    notes: e.notes || '',
    createdAt: e.created_at,
  }));
  return { entries, totalCount: result?.total_count ?? 0 };
}

export async function fetchTopBorrowers(
  outletId: string,
  limit: number = 5,
): Promise<KhataTopBorrower[]> {
  const { data, error } = await supabase.rpc('get_khata_top_borrowers', {
    p_outlet_id: outletId,
    p_limit: limit,
  });
  if (error) {
    console.error('fetchTopBorrowers error:', error);
    return [];
  }
  return ((data as any[]) || []).map((b: any) => ({
    customerId: b.customer_id,
    customerName: b.customer_name,
    phone: b.phone || '',
    outstandingAmount: b.outstanding_amount,
  }));
}
