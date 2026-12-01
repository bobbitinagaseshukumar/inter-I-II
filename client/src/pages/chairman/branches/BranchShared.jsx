import React, { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';

export const STATUS_STYLES = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  INACTIVE: 'bg-amber-50 text-amber-700 border-amber-200',
  ARCHIVED: 'bg-slate-100 text-slate-600 border-slate-200',
  UNDER_REVIEW: 'bg-blue-50 text-blue-700 border-blue-200',
};

export const BranchStatusBadge = ({ status }) => {
  const normalized = String(status || 'ACTIVE').toUpperCase();
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
        STATUS_STYLES[normalized] || STATUS_STYLES.ACTIVE
      }`}
    >
      {normalized.replace(/_/g, ' ')}
    </span>
  );
};

export const UtilizationBar = ({ enrolled = 0, capacity = 0 }) => {
  const cap = Number(capacity || 0);
  const enr = Number(enrolled || 0);
  const pct = cap > 0 ? Math.min(100, Math.round((enr / cap) * 100)) : 0;
  const over = enr > cap && cap > 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] tabular-nums">
        <span className="font-semibold text-slate-700">
          {enr} / {cap} seats
        </span>
        <span className={over ? 'font-bold text-rose-600' : 'text-slate-500 font-medium'}>
          {over ? `Over (${Math.round((enr / cap) * 100)}%)` : `${pct}%`}
        </span>
      </div>
      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            over ? 'bg-rose-500' : pct >= 90 ? 'bg-amber-500' : 'bg-blue-600'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

export const ReasonActionModal = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm Action',
  confirmTone = 'danger',
  requireReason = true,
  extraWarning = null,
  showOverrideCheckbox = false,
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');
  const [overrideChecked, setOverrideChecked] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const submit = async (e) => {
    e.preventDefault();
    if (requireReason && reason.trim().length < 3) return;
    if (showOverrideCheckbox && !overrideChecked) return;
    setBusy(true);
    try {
      await onConfirm({ reason: reason.trim(), overrideChecked });
      setReason('');
      setOverrideChecked(false);
    } finally {
      setBusy(false);
    }
  };

  const btnCls =
    confirmTone === 'danger'
      ? 'bg-rose-600 hover:bg-rose-700 text-white'
      : confirmTone === 'emerald'
      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
      : 'bg-blue-600 hover:bg-blue-700 text-white';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          {description && <p className="text-xs text-slate-600 leading-relaxed">{description}</p>}
          {extraWarning && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 font-medium">
              {extraWarning}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Reason {requireReason ? '(required, min 3 chars)' : '(optional)'}
            </label>
            <textarea
              rows={3}
              required={requireReason}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter institutional rationale for the permanent audit log..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
          {showOverrideCheckbox && (
            <label className="flex items-start gap-2 text-xs text-slate-700 bg-rose-50 border border-rose-200 p-3 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={overrideChecked}
                onChange={(e) => setOverrideChecked(e.target.checked)}
                className="mt-0.5 rounded border-rose-300 text-rose-600 focus:ring-rose-500"
              />
              <span>
                I acknowledge existing student enrollments exceed this capacity and want to override without removing enrolled students.
              </span>
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || (requireReason && reason.trim().length < 3) || (showOverrideCheckbox && !overrideChecked)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50 ${btnCls}`}
            >
              {busy ? 'Processing...' : confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const AcademicYearSelect = ({ years = [], value, onChange, includeAll = true }) => (
  <select
    value={value || ''}
    onChange={(e) => onChange(e.target.value)}
    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
  >
    {includeAll && <option value="">Current / Selected Academic Year</option>}
    {years.map((y) => (
      <option key={y.id} value={y.id}>
        {y.name} {y.is_current ? '(Active)' : ''}
      </option>
    ))}
  </select>
);
