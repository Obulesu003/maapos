'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  fetchReminderSchedules,
  setReminderSchedule,
  fetchMessageLogs,
} from '../khata-api';
import { exportToCSV } from '../khata-utils';

/* ---------- Types ---------- */

interface ReminderSchedule {
  id: string;
  days_after_borrow: number;
  template_name: string;
  active: boolean;
}

interface MessageLog {
  id: string;
  customer_name: string;
  phone: string;
  template: string;
  status: 'queued' | 'sent' | 'delivered' | 'read' | 'failed';
  sent_at: string;
  delivered_at?: string;
}

type StatusFilter = 'all' | 'sent' | 'delivered' | 'failed';

interface RemindersTabProps {
  outletId: string;
}

/* ---------- Helpers ---------- */

const statusBadge: Record<
  string,
  { bg: string; text: string; bold?: boolean }
> = {
  queued: { bg: 'bg-slate-600/30', text: 'text-slate-300' },
  sent: { bg: 'bg-blue-600/20', text: 'text-blue-400' },
  delivered: { bg: 'bg-emerald-600/20', text: 'text-emerald-400' },
  read: { bg: 'bg-emerald-600/30', text: 'text-emerald-300', bold: true },
  failed: { bg: 'bg-red-600/20', text: 'text-red-400' },
};

function formatDateTime(d?: string) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/* ---------- Component ---------- */

export default function RemindersTab({ outletId }: RemindersTabProps) {
  /* --- Schedules state --- */
  const [schedules, setSchedules] = useState<ReminderSchedule[]>([]);
  const [schedulesLoading, setSchedulesLoading] = useState(true);
  const [schedulesError, setSchedulesError] = useState('');

  /* Inline form for adding */
  const [showAddForm, setShowAddForm] = useState(false);
  const [newDays, setNewDays] = useState<number>(3);
  const [newTemplate, setNewTemplate] = useState('');
  const [newActive, setNewActive] = useState(true);
  const [addSaving, setAddSaving] = useState(false);

  /* Inline edit */
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDays, setEditDays] = useState<number>(0);
  const [editTemplate, setEditTemplate] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [editSaving, setEditSaving] = useState(false);

  /* Delete confirmation */
  const [deletingId, setDeletingId] = useState<string | null>(null);

  /* --- Message logs state --- */
  const [logs, setLogs] = useState<MessageLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsError, setLogsError] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  /* ---------- Data loading ---------- */

  const loadSchedules = useCallback(async () => {
    setSchedulesLoading(true);
    setSchedulesError('');
    try {
      const data = await fetchReminderSchedules(outletId);
      setSchedules(data);
    } catch {
      setSchedulesError('Failed to load reminder schedules. Try again.');
    } finally {
      setSchedulesLoading(false);
    }
  }, [outletId]);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    setLogsError('');
    try {
      const data = await fetchMessageLogs(outletId);
      setLogs(data);
    } catch {
      setLogsError('Failed to load message logs. Try again.');
    } finally {
      setLogsLoading(false);
    }
  }, [outletId]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  /* ---------- Schedule CRUD ---------- */

  async function handleAddSchedule() {
    if (!newTemplate.trim()) return;
    setAddSaving(true);
    try {
      await setReminderSchedule(outletId, newDays, newTemplate.trim(), newActive);
      setShowAddForm(false);
      setNewDays(3);
      setNewTemplate('');
      setNewActive(true);
      await loadSchedules();
    } catch {
      setSchedulesError('Failed to save schedule. Try again.');
    } finally {
      setAddSaving(false);
    }
  }

  function startEdit(s: ReminderSchedule) {
    setEditingId(s.id);
    setEditDays(s.days_after_borrow);
    setEditTemplate(s.template_name);
    setEditActive(s.active);
  }

  async function handleSaveEdit() {
    if (!editingId || !editTemplate.trim()) return;
    setEditSaving(true);
    try {
      await setReminderSchedule(outletId, editDays, editTemplate.trim(), editActive);
      setEditingId(null);
      await loadSchedules();
    } catch {
      setSchedulesError('Failed to update schedule. Try again.');
    } finally {
      setEditSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      // Soft-delete: find the schedule and mark it inactive
      const schedule = schedules.find((s) => s.id === id);
      if (schedule) {
        await setReminderSchedule(
          outletId,
          schedule.days_after_borrow,
          schedule.template_name,
          false
        );
      }
      setDeletingId(null);
      await loadSchedules();
    } catch {
      setSchedulesError('Failed to delete schedule. Try again.');
    }
  }

  /* ---------- CSV export ---------- */

  function handleExportLogs() {
    const headers = [
      'Customer',
      'Phone',
      'Template',
      'Status',
      'Sent At',
      'Delivered At',
    ];
    const rows = filteredLogs.map((l) => [
      l.customer_name,
      l.phone,
      l.template,
      l.status,
      l.sent_at,
      l.delivered_at || '',
    ]);
    exportToCSV(headers, rows, `khata-message-logs-${new Date().toISOString().slice(0, 10)}.csv`);
  }

  /* ---------- Client-side filtering ---------- */

  const filteredLogs = useMemo(() => {
    let result = logs;
    if (statusFilter !== 'all') {
      result = result.filter((l) => l.status === statusFilter);
    }
    if (dateFrom) {
      const from = new Date(dateFrom);
      result = result.filter((l) => new Date(l.sent_at) >= from);
    }
    if (dateTo) {
      const to = new Date(dateTo);
      to.setDate(to.getDate() + 1); // include the full "to" day
      result = result.filter((l) => new Date(l.sent_at) < to);
    }
    return result;
  }, [logs, statusFilter, dateFrom, dateTo]);

  /* ---------- Filter pills ---------- */

  const filterOptions: { id: StatusFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'sent', label: 'Sent' },
    { id: 'delivered', label: 'Delivered' },
    { id: 'failed', label: 'Failed' },
  ];

  /* ---------- Render ---------- */

  return (
    <div className="space-y-6">
      {/* ===== Section 1: Reminder Schedules ===== */}
      <div className="bg-slate-800/50 border border-white/5 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-white/5 flex items-center justify-between">
          <h3 className="text-white font-semibold">Reminder Schedules</h3>
          <button
            onClick={() => setShowAddForm(true)}
            className="px-3 py-1.5 text-xs font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors"
          >
            + Add Schedule
          </button>
        </div>

        {/* Error banner */}
        {schedulesError && (
          <div className="mx-4 mt-4 bg-red-500/10 border border-red-500/30 rounded-lg p-3 flex items-center justify-between">
            <p className="text-sm text-red-400">{schedulesError}</p>
            <button
              onClick={() => {
                setSchedulesError('');
                loadSchedules();
              }}
              className="text-xs text-red-300 underline ml-3"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading skeleton */}
        {schedulesLoading ? (
          <div className="p-8 text-center">
            <div className="animate-pulse space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-10 bg-slate-700/40 rounded-lg"
                />
              ))}
            </div>
          </div>
        ) : schedules.length === 0 && !showAddForm ? (
          <div className="p-8 text-center">
            <p className="text-slate-500 text-sm">
              No reminder schedules configured
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">
                    Days After Borrow
                  </th>
                  <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">
                    Template Name
                  </th>
                  <th className="text-center text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">
                    Active
                  </th>
                  <th className="text-right text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {schedules.map((s) =>
                  editingId === s.id ? (
                    /* ---- Inline edit row ---- */
                    <tr
                      key={s.id}
                      className="border-b border-white/5 bg-slate-700/20"
                    >
                      <td className="px-4 py-2">
                        <input
                          type="number"
                          min={1}
                          value={editDays}
                          onChange={(e) =>
                            setEditDays(parseInt(e.target.value) || 1)
                          }
                          className="w-20 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-white text-sm focus:ring-1 focus:ring-indigo-500 outline-none"
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="text"
                          value={editTemplate}
                          onChange={(e) => setEditTemplate(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-white text-sm focus:ring-1 focus:ring-indigo-500 outline-none"
                        />
                      </td>
                      <td className="px-4 py-2 text-center">
                        <button
                          onClick={() => setEditActive(!editActive)}
                          className={`w-10 h-5 rounded-full transition-colors relative ${
                            editActive ? 'bg-emerald-600' : 'bg-slate-600'
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                              editActive ? 'left-5' : 'left-0.5'
                            }`}
                          />
                        </button>
                      </td>
                      <td className="px-4 py-2 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={handleSaveEdit}
                            disabled={editSaving}
                            className="px-2 py-1 text-xs bg-emerald-600/20 text-emerald-400 rounded-md hover:bg-emerald-600/30 transition-colors disabled:opacity-50"
                          >
                            {editSaving ? '...' : 'Save'}
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="px-2 py-1 text-xs bg-slate-600/20 text-slate-400 rounded-md hover:bg-slate-600/30 transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    /* ---- Normal row ---- */
                    <tr
                      key={s.id}
                      className="border-b border-white/5 hover:bg-slate-700/20 transition-colors"
                    >
                      <td className="px-4 py-3 text-white">
                        {s.days_after_borrow}
                      </td>
                      <td className="px-4 py-3 text-white">
                        {s.template_name}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-block w-2 h-2 rounded-full ${
                            s.active ? 'bg-emerald-400' : 'bg-slate-500'
                          }`}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {deletingId === s.id ? (
                          <div className="flex items-center justify-end gap-1">
                            <span className="text-xs text-red-400 mr-1">
                              Delete?
                            </span>
                            <button
                              onClick={() => handleDelete(s.id)}
                              className="px-2 py-1 text-xs bg-red-600/20 text-red-400 rounded-md hover:bg-red-600/30 transition-colors"
                            >
                              Yes
                            </button>
                            <button
                              onClick={() => setDeletingId(null)}
                              className="px-2 py-1 text-xs bg-slate-600/20 text-slate-400 rounded-md hover:bg-slate-600/30 transition-colors"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => startEdit(s)}
                              className="px-2 py-1 text-xs bg-indigo-600/20 text-indigo-400 rounded-md hover:bg-indigo-600/30 transition-colors"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => setDeletingId(s.id)}
                              className="px-2 py-1 text-xs bg-red-600/20 text-red-400 rounded-md hover:bg-red-600/30 transition-colors"
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                )}

                {/* ---- Inline add row ---- */}
                {showAddForm && (
                  <tr className="border-b border-white/5 bg-indigo-900/10">
                    <td className="px-4 py-2">
                      <input
                        type="number"
                        min={1}
                        value={newDays}
                        onChange={(e) =>
                          setNewDays(parseInt(e.target.value) || 1)
                        }
                        className="w-20 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-white text-sm focus:ring-1 focus:ring-indigo-500 outline-none"
                        placeholder="Days"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="text"
                        value={newTemplate}
                        onChange={(e) => setNewTemplate(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-white text-sm focus:ring-1 focus:ring-indigo-500 outline-none"
                        placeholder="Template name"
                      />
                    </td>
                    <td className="px-4 py-2 text-center">
                      <button
                        onClick={() => setNewActive(!newActive)}
                        className={`w-10 h-5 rounded-full transition-colors relative ${
                          newActive ? 'bg-emerald-600' : 'bg-slate-600'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                            newActive ? 'left-5' : 'left-0.5'
                          }`}
                        />
                      </button>
                    </td>
                    <td className="px-4 py-2 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={handleAddSchedule}
                          disabled={addSaving || !newTemplate.trim()}
                          className="px-2 py-1 text-xs bg-emerald-600/20 text-emerald-400 rounded-md hover:bg-emerald-600/30 transition-colors disabled:opacity-50"
                        >
                          {addSaving ? '...' : 'Save'}
                        </button>
                        <button
                          onClick={() => setShowAddForm(false)}
                          className="px-2 py-1 text-xs bg-slate-600/20 text-slate-400 rounded-md hover:bg-slate-600/30 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ===== Section 2: Message Logs ===== */}
      <div className="bg-slate-800/50 border border-white/5 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-white/5 flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-white font-semibold">Message Logs</h3>
          <button
            onClick={handleExportLogs}
            disabled={filteredLogs.length === 0}
            className="px-3 py-1.5 text-xs font-medium bg-slate-700 text-slate-300 rounded-lg hover:bg-slate-600 transition-colors disabled:opacity-40"
          >
            Export CSV
          </button>
        </div>

        {/* Filters */}
        <div className="p-4 border-b border-white/5 flex flex-wrap items-center gap-3">
          {/* Status filter pills */}
          <div className="flex gap-1 bg-slate-900/50 rounded-lg p-0.5">
            {filterOptions.map((f) => (
              <button
                key={f.id}
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                  statusFilter === f.id
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Date range */}
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white text-xs focus:ring-1 focus:ring-indigo-500 outline-none"
            />
            <span className="text-slate-500 text-xs">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white text-xs focus:ring-1 focus:ring-indigo-500 outline-none"
            />
          </div>
        </div>

        {/* Error banner */}
        {logsError && (
          <div className="mx-4 mt-4 bg-red-500/10 border border-red-500/30 rounded-lg p-3 flex items-center justify-between">
            <p className="text-sm text-red-400">{logsError}</p>
            <button
              onClick={() => {
                setLogsError('');
                loadLogs();
              }}
              className="text-xs text-red-300 underline ml-3"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading skeleton */}
        {logsLoading ? (
          <div className="p-8 text-center">
            <div className="animate-pulse space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-10 bg-slate-700/40 rounded-lg"
                />
              ))}
            </div>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-slate-500 text-sm">No message logs yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">
                    Customer
                  </th>
                  <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3 hidden md:table-cell">
                    Phone
                  </th>
                  <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">
                    Template
                  </th>
                  <th className="text-center text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3">
                    Status
                  </th>
                  <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3 hidden md:table-cell">
                    Sent At
                  </th>
                  <th className="text-left text-slate-400 text-xs font-medium uppercase tracking-wider px-4 py-3 hidden lg:table-cell">
                    Delivered At
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => {
                  const badge = statusBadge[log.status] || statusBadge.queued;
                  return (
                    <tr
                      key={log.id}
                      className="border-b border-white/5 hover:bg-slate-700/20 transition-colors"
                    >
                      <td className="px-4 py-3 text-white">
                        {log.customer_name}
                      </td>
                      <td className="px-4 py-3 text-slate-400 hidden md:table-cell">
                        {log.phone}
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        {log.template}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-block text-xs px-2 py-0.5 rounded-full ${badge.bg} ${badge.text} ${badge.bold ? 'font-bold' : 'font-medium'}`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-400 hidden md:table-cell">
                        {formatDateTime(log.sent_at)}
                      </td>
                      <td className="px-4 py-3 text-slate-400 hidden lg:table-cell">
                        {formatDateTime(log.delivered_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
