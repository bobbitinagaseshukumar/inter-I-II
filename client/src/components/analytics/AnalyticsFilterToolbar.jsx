import React from 'react';
import { Filter, X, RotateCcw } from 'lucide-react';
import { Button } from '../ui/Button';

/**
 * Reusable Analytics Filter Toolbar
 * Dynamically renders provided dropdown filters (branch, year, section, subject, status)
 * with badge chips for active selections and reset trigger.
 */
export const AnalyticsFilterToolbar = ({
  filters = {},
  values = {},
  onChange,
  onReset,
  className = '',
}) => {
  const activeCount = Object.values(values).filter(Boolean).length;

  return (
    <div
      className={`bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs space-y-3 ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-slate-800 font-semibold text-xs uppercase tracking-wider">
          <Filter className="w-3.5 h-3.5 text-indigo-600" />
          <span>Analytics Filter Criteria</span>
          {activeCount > 0 && (
            <span className="bg-indigo-50 text-indigo-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-indigo-100">
              {activeCount} active
            </span>
          )}
        </div>

        {activeCount > 0 && (
          <Button
            size="xs"
            variant="ghost"
            icon={RotateCcw}
            onClick={onReset}
            className="text-slate-500 hover:text-slate-800"
          >
            Clear Filters
          </Button>
        )}
      </div>

      {/* Select Controls Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {filters.academicYear && (
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Academic Year
            </label>
            <select
              value={values.academicYear || ''}
              onChange={(e) => onChange('academicYear', e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2 focus:bg-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Academic Years</option>
              {filters.academicYear.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {filters.branch && (
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Stream / Branch
            </label>
            <select
              value={values.branch || ''}
              onChange={(e) => onChange('branch', e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2 focus:bg-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Branches</option>
              {filters.branch.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {filters.studentYear && (
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Student Year
            </label>
            <select
              value={values.studentYear || ''}
              onChange={(e) => onChange('studentYear', e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2 focus:bg-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Years</option>
              {filters.studentYear.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {filters.section && (
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Section
            </label>
            <select
              value={values.section || ''}
              onChange={(e) => onChange('section', e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2 focus:bg-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Sections</option>
              {filters.section.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {filters.status && (
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Fee / Admission Status
            </label>
            <select
              value={values.status || ''}
              onChange={(e) => onChange('status', e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-2 focus:bg-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Statuses</option>
              {filters.status.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </div>
  );
};
