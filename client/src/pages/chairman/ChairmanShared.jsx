import React from 'react';
import { CheckCircle2, AlertCircle, Download, Upload, FileText } from 'lucide-react';

export const ChairmanHeader = ({
  eyebrow = 'Chairman Control Centre',
  title,
  subtitle,
  actions,
}) => (
  <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
    <div>
      <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 block">
        {eyebrow}
      </span>
      <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
        {title}
      </h1>
      {subtitle && (
        <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-3xl">
          {subtitle}
        </p>
      )}
    </div>
    {actions && (
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {actions}
      </div>
    )}
  </div>
);

export const ToastBanner = ({ notice, onClear }) => {
  if (!notice?.message) return null;
  const isErr = notice.type === 'error';
  return (
    <div
      className={`rounded-xl px-4 py-3 border text-xs font-medium flex items-center justify-between gap-3 ${
        isErr
          ? 'bg-rose-50 border-rose-200 text-rose-800'
          : 'bg-emerald-50 border-emerald-200 text-emerald-800'
      }`}
    >
      <div className="flex items-center gap-2">
        {isErr ? (
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
        ) : (
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
        )}
        <span>{notice.message}</span>
      </div>
      {onClear && (
        <button
          type="button"
          onClick={onClear}
          className="text-[11px] font-semibold underline opacity-80 hover:opacity-100"
        >
          Dismiss
        </button>
      )}
    </div>
  );
};

export const StatTile = ({ label, value, sub, icon: Icon, tone = 'blue' }) => {
  const tones = {
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
    indigo: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex items-start justify-between gap-3">
      <div className="min-w-0">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block truncate">
          {label}
        </span>
        <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 tracking-tight tabular-nums">
          {value}
        </div>
        {sub && <span className="text-[11px] text-slate-500 mt-0.5 block truncate">{sub}</span>}
      </div>
      {Icon && (
        <div className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${tones[tone] || tones.blue}`}>
          <Icon className="w-4 h-4" />
        </div>
      )}
    </div>
  );
};

export const FilePickerButton = ({
  label = 'Upload from Device',
  accept = 'image/*,application/pdf',
  onFileLoaded,
  maxMb = 3,
}) => {
  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > maxMb * 1024 * 1024) {
      onFileLoaded?.({ error: `File must be under ${maxMb} MB.` });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      onFileLoaded?.({
        name: file.name,
        mimeType: file.type,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
        dataUrl: String(reader.result || ''),
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer transition-colors">
      <Upload className="w-3.5 h-3.5 text-blue-600" />
      <span>{label}</span>
      <input type="file" accept={accept} onChange={handleFile} className="hidden" />
    </label>
  );
};

export const exportCsvFile = (filename, columns, rows) => {
  const escapeCell = (val) => {
    const str = String(val ?? '').replace(/\r?\n/g, ' ');
    return `"${str.replace(/"/g, '""')}"`;
  };
  const header = columns.map((c) => escapeCell(c.label)).join(',');
  const body = rows.map((r) => columns.map((c) => escapeCell(r[c.key])).join(',')).join('\n');
  const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const ExportCsvButton = ({ filename, columns, rows, label = 'Export CSV' }) => (
  <button
    type="button"
    onClick={() => exportCsvFile(filename, columns, rows)}
    disabled={!rows?.length}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold text-slate-700"
  >
    <Download className="w-3.5 h-3.5 text-blue-600" />
    <span>{label}</span>
  </button>
);

export const PrintPageButton = ({ label = 'Print Report' }) => (
  <button
    type="button"
    onClick={() => window.print()}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
  >
    <FileText className="w-3.5 h-3.5 text-slate-600" />
    <span>{label}</span>
  </button>
);
