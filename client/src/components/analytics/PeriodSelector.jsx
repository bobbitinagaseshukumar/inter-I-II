import React from 'react';
import { Calendar } from 'lucide-react';

/**
 * Reusable Period / Date-Range Selector
 * Supports preset intervals: 'today', '7d', '30d', 'this_month', 'last_month', 'term', 'custom'.
 */
export const PeriodSelector = ({
  selected = 'this_month',
  onChange,
  showCustom = true,
  startDate,
  endDate,
  onDateChange,
  className = '',
}) => {
  const presets = [
    { id: 'today', label: 'Today' },
    { id: '7d', label: 'Last 7 Days' },
    { id: '30d', label: 'Last 30 Days' },
    { id: 'this_month', label: 'This Month' },
    { id: 'last_month', label: 'Previous Month' },
    { id: 'term', label: 'This Academic Term' },
  ];

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
        {presets.map((preset) => {
          const isActive = selected === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange(preset.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                isActive
                  ? 'bg-white text-indigo-700 shadow-xs border border-slate-200/60'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {showCustom && selected === 'custom' && (
        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs shadow-xs">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          <input
            type="date"
            value={startDate || ''}
            onChange={(e) => onDateChange?.('startDate', e.target.value)}
            className="text-xs text-slate-700 bg-transparent border-none focus:outline-none"
            aria-label="Start Date"
          />
          <span className="text-slate-400 font-medium">to</span>
          <input
            type="date"
            value={endDate || ''}
            onChange={(e) => onDateChange?.('endDate', e.target.value)}
            className="text-xs text-slate-700 bg-transparent border-none focus:outline-none"
            aria-label="End Date"
          />
        </div>
      )}
    </div>
  );
};
