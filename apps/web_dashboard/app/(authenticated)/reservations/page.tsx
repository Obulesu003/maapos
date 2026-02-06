'use client';

import { useState } from 'react';

// Types
interface Reservation {
  id: string;
  customerName: string;
  customerPhone: string;
  partySize: number;
  reservationDate: string;
  reservationTime: string;
  tableId?: string;
  section?: string;
  status: 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled' | 'no_show';
  specialRequests?: string;
}

// Mock data
const mockReservations: Reservation[] = [
  { id: 'r1', customerName: 'Rahul Sharma', customerPhone: '9876543210', partySize: 4, reservationDate: '2026-01-27', reservationTime: '19:00', section: 'indoor', status: 'confirmed' },
  { id: 'r2', customerName: 'Priya Patel', customerPhone: '9876543211', partySize: 2, reservationDate: '2026-01-27', reservationTime: '19:30', section: 'outdoor', status: 'pending' },
  { id: 'r3', customerName: 'Amit Kumar', customerPhone: '9876543212', partySize: 6, reservationDate: '2026-01-27', reservationTime: '20:00', section: 'private', status: 'confirmed', specialRequests: 'Birthday cake at 9pm' },
  { id: 'r4', customerName: 'Sneha Gupta', customerPhone: '9876543213', partySize: 3, reservationDate: '2026-01-27', reservationTime: '20:30', section: 'indoor', status: 'seated' },
];

const timeSlots = ['12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30'];

const statusColors: Record<string, string> = {
  pending: 'bg-yellow-500/20 text-yellow-400 border-yellow-500',
  confirmed: 'bg-green-500/20 text-green-400 border-green-500',
  seated: 'bg-blue-500/20 text-blue-400 border-blue-500',
  completed: 'bg-slate-500/20 text-slate-400 border-slate-500',
  cancelled: 'bg-red-500/20 text-red-400 border-red-500',
  no_show: 'bg-orange-500/20 text-orange-400 border-orange-500',
};

export default function ReservationsPage() {
  const [selectedDate, setSelectedDate] = useState('2026-01-27');
  const [reservations, setReservations] = useState(mockReservations);
  const [showAddModal, setShowAddModal] = useState(false);
  const [filter, setFilter] = useState<string>('all');

  const filteredReservations = reservations.filter(r => {
    if (filter === 'all') return r.reservationDate === selectedDate;
    return r.reservationDate === selectedDate && r.status === filter;
  });

  const updateStatus = (id: string, newStatus: Reservation['status']) => {
    setReservations(prev => prev.map(r => 
      r.id === id ? { ...r, status: newStatus } : r
    ));
  };

  // Summary counts
  const todayReservations = reservations.filter(r => r.reservationDate === selectedDate);
  const confirmed = todayReservations.filter(r => r.status === 'confirmed').length;
  const totalGuests = todayReservations.reduce((sum, r) => sum + r.partySize, 0);

  return (
    <div className="min-h-screen bg-slate-900 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Table Reservations</h1>
            <p className="text-slate-400">Manage bookings and waitlist</p>
          </div>
          <div className="flex gap-3">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-4 py-2 bg-slate-800 text-white rounded-lg border border-slate-700"
              aria-label="Select date"
            />
            <button
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500"
              aria-label="Add new reservation"
            >
              + New Reservation
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-4 gap-6 mb-8" role="region" aria-label="Reservation summary">
          <SummaryCard label="Total Bookings" value={todayReservations.length} color="indigo" />
          <SummaryCard label="Confirmed" value={confirmed} color="green" />
          <SummaryCard label="Expected Guests" value={totalGuests} color="blue" />
          <SummaryCard label="Available Tables" value={12} color="amber" />
        </div>

        {/* Status Filter */}
        <div className="flex gap-2 mb-6" role="group" aria-label="Filter by status">
          {['all', 'pending', 'confirmed', 'seated', 'completed'].map(status => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`px-4 py-2 rounded-lg capitalize transition ${
                filter === status 
                  ? 'bg-indigo-600 text-white' 
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
              }`}
              aria-pressed={filter === status}
            >
              {status}
            </button>
          ))}
        </div>

        {/* Timeline View */}
        <div className="bg-slate-800 rounded-xl overflow-hidden">
          <table className="w-full" role="grid" aria-label="Reservations table">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Time</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Guest</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Party Size</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Section</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Status</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Notes</th>
                <th className="px-6 py-3 text-left text-sm text-slate-300">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredReservations.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                    No reservations for this date
                  </td>
                </tr>
              ) : (
                filteredReservations.map(r => (
                  <tr key={r.id} className="border-t border-slate-700 hover:bg-slate-750">
                    <td className="px-6 py-4 text-white font-medium">{r.reservationTime}</td>
                    <td className="px-6 py-4">
                      <div>
                        <p className="text-white font-medium">{r.customerName}</p>
                        <p className="text-slate-400 text-sm">{r.customerPhone}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-white">{r.partySize} guests</td>
                    <td className="px-6 py-4 text-slate-400 capitalize">{r.section || '-'}</td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium border ${statusColors[r.status]}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-400 text-sm max-w-[200px] truncate">
                      {r.specialRequests || '-'}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        {r.status === 'pending' && (
                          <button
                            onClick={() => updateStatus(r.id, 'confirmed')}
                            className="px-3 py-1 bg-green-600 text-white text-sm rounded hover:bg-green-700"
                            aria-label={`Confirm reservation for ${r.customerName}`}
                          >
                            Confirm
                          </button>
                        )}
                        {r.status === 'confirmed' && (
                          <button
                            onClick={() => updateStatus(r.id, 'seated')}
                            className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700"
                            aria-label={`Mark ${r.customerName} as seated`}
                          >
                            Seat
                          </button>
                        )}
                        {r.status !== 'cancelled' && r.status !== 'completed' && (
                          <button
                            onClick={() => updateStatus(r.id, 'cancelled')}
                            className="px-3 py-1 bg-red-600/20 text-red-400 text-sm rounded hover:bg-red-600/40"
                            aria-label={`Cancel reservation for ${r.customerName}`}
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="bg-slate-800 rounded-xl p-6" role="status" aria-label={`${label}: ${value}`}>
      <p className="text-slate-400 text-sm mb-1">{label}</p>
      <p className={`text-3xl font-bold text-${color}-400`}>{value}</p>
    </div>
  );
}
