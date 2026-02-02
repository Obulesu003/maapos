'use client';

import { useState } from 'react';

interface DateRange {
  start: Date;
  end: Date;
  label: string;
}

const presets: DateRange[] = [
  { start: new Date(), end: new Date(), label: 'Today' },
  { start: new Date(Date.now() - 86400000), end: new Date(Date.now() - 86400000), label: 'Yesterday' },
  { start: new Date(Date.now() - 7 * 86400000), end: new Date(), label: 'Last 7 Days' },
  { start: new Date(Date.now() - 30 * 86400000), end: new Date(), label: 'Last 30 Days' },
  { start: new Date(new Date().getFullYear(), new Date().getMonth(), 1), end: new Date(), label: 'This Month' },
];

interface DateRangePickerProps {
  onRangeChange: (range: DateRange) => void;
  selectedRange: DateRange;
}

export default function DateRangePicker({ onRangeChange, selectedRange }: DateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const handlePresetSelect = (preset: DateRange) => {
    onRangeChange(preset);
    setIsOpen(false);
  };

  const handleCustomApply = () => {
    if (customStart && customEnd) {
      onRangeChange({
        start: new Date(customStart),
        end: new Date(customEnd),
        label: 'Custom',
      });
      setIsOpen(false);
    }
  };

  return (
    <div className="relative">
      {/* Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-white rounded-lg border border-slate-700 hover:border-indigo-500"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <span>{selectedRange.label}: {formatDate(selectedRange.start)} - {formatDate(selectedRange.end)}</span>
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute top-full left-0 mt-2 w-80 bg-slate-800 rounded-xl shadow-xl border border-slate-700 z-50">
          {/* Presets */}
          <div className="p-3 border-b border-slate-700">
            <p className="text-slate-400 text-xs mb-2">Quick Select</p>
            <div className="flex flex-wrap gap-2">
              {presets.map((preset) => (
                <button
                  key={preset.label}
                  onClick={() => handlePresetSelect(preset)}
                  className={`px-3 py-1 rounded-lg text-sm ${
                    selectedRange.label === preset.label
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Range */}
          <div className="p-3">
            <p className="text-slate-400 text-xs mb-2">Custom Range</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-500 text-xs">Start Date</label>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="w-full mt-1 px-2 py-1.5 bg-slate-700 text-white rounded border border-slate-600 text-sm"
                />
              </div>
              <div>
                <label className="text-slate-500 text-xs">End Date</label>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="w-full mt-1 px-2 py-1.5 bg-slate-700 text-white rounded border border-slate-600 text-sm"
                />
              </div>
            </div>
            <button
              onClick={handleCustomApply}
              className="w-full mt-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm"
            >
              Apply Custom Range
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Export types for use in other components
export type { DateRange };
