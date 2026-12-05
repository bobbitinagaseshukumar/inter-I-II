import React from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';

export const DateRangeToolbar = ({ preset, setPreset, dateFrom, setDateFrom, dateTo, setDateTo, onRefresh, onExportCsv }) => {
  const presets = [
    { id: 'today', label: 'Today' },
    { id: 'yesterday', label: 'Yesterday' },
    { id: 'last_7_days', label: 'Last 7 Days' },
    { id: 'last_30_days', label: 'Last 30 Days' },
    { id: 'last_90_days', label: 'Last 90 Days' },
    { id: 'current_month', label: 'Current Month' },
    { id: 'previous_month', label: 'Previous Month' },
    { id: 'custom', label: 'Custom Range' },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPreset(p.id)}
            className={`px-2.5 py-1.5 rounded-lg font-semibold transition-colors ${
              preset === p.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {p.label}
          </button>
        ))}
        {preset === 'custom' && (
          <div className="flex items-center gap-1.5 ml-2">
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="px-2 py-1 rounded border border-slate-300" />
            <span>to</span>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="px-2 py-1 rounded border border-slate-300" />
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        {onExportCsv && (
          <button type="button" onClick={onExportCsv} className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700 hover:bg-slate-50">
            Export CSV
          </button>
        )}
        {onRefresh && (
          <button type="button" onClick={onRefresh} className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800">
            Refresh
          </button>
        )}
      </div>
    </div>
  );
};

export const MetricKpiCard = ({ label, value, changePct = null, subtitle = '', tone = 'default' }) => {
  const accent =
    tone === 'blue'
      ? 'border-blue-200 bg-blue-50/40'
      : tone === 'emerald'
      ? 'border-emerald-200 bg-emerald-50/40'
      : tone === 'amber'
      ? 'border-amber-200 bg-amber-50/40'
      : 'border-slate-200 bg-white';

  return (
    <div className={`rounded-2xl border p-4 shadow-xs space-y-1 ${accent}`}>
      <div className="text-[11px] font-semibold text-slate-500">{label}</div>
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-2xl font-extrabold text-slate-900">{value ?? 0}</div>
        {changePct !== null && changePct !== undefined && (
          <span
            className={`inline-flex items-center gap-0.5 text-[11px] font-bold px-1.5 py-0.5 rounded ${
              changePct >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
            }`}
          >
            {changePct >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {changePct > 0 ? `+${changePct}%` : `${changePct}%`}
          </span>
        )}
      </div>
      {subtitle && <div className="text-[10px] text-slate-400">{subtitle}</div>}
    </div>
  );
};

export const TrendLineChart = ({ data = [], xKey = 'day', yKey = 'page_views', label = 'Trend' }) => {
  if (!Array.isArray(data) || data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
        No recorded time-series data in the selected date window yet.
      </div>
    );
  }
  const vals = data.map((d) => Number(d[yKey] || 0));
  const maxVal = Math.max(1, ...vals);
  const w = 640;
  const h = 160;
  const pad = 20;
  const stepX = data.length > 1 ? (w - pad * 2) / (data.length - 1) : 0;
  const points = data.map((d, idx) => {
    const x = data.length === 1 ? w / 2 : pad + idx * stepX;
    const y = h - pad - ((Number(d[yKey] || 0) / maxVal) * (h - pad * 2));
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-44 bg-slate-50/50 rounded-xl border border-slate-100" role="img" aria-label={label}>
        <polyline fill="none" stroke="#2563EB" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" points={points.join(' ')} />
        {data.map((d, idx) => {
          const [cx, cy] = points[idx].split(',');
          return (
            <circle key={idx} cx={cx} cy={cy} r="4" fill="#1D4ED8">
              <title>{`${String(d[xKey]).slice(0, 10)}: ${d[yKey]}`}</title>
            </circle>
          );
        })}
      </svg>
      <div className="flex justify-between text-[10px] text-slate-400 px-1">
        <span>{String(data[0]?.[xKey] || '').slice(0, 10)}</span>
        <span>Peak: {maxVal}</span>
        <span>{String(data[data.length - 1]?.[xKey] || '').slice(0, 10)}</span>
      </div>
    </div>
  );
};

export const HorizontalBarChart = ({ items = [], labelKey = 'label', valueKey = 'count', emptyText = 'No recorded events yet.' }) => {
  if (!Array.isArray(items) || items.length === 0) {
    return (
      <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
        {emptyText}
      </div>
    );
  }
  const max = Math.max(1, ...items.map((i) => Number(i[valueKey] || 0)));
  return (
    <div className="space-y-2.5">
      {items.map((item, idx) => {
        const val = Number(item[valueKey] || 0);
        const pct = Math.max(2, Math.round((val / max) * 100));
        return (
          <div key={idx} className="space-y-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-700 truncate">{item[labelKey] || 'Unknown'}</span>
              <span className="font-bold text-slate-900 shrink-0">{val}</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full bg-blue-600 rounded-full" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const ConversionFunnelChart = ({ stages = [] }) => {
  if (!Array.isArray(stages) || stages.length === 0) {
    return <div className="p-6 text-center text-xs text-slate-400">No funnel data yet.</div>;
  }
  const top = Math.max(1, ...stages.map((s) => Number(s.count || 0)));
  return (
    <div className="space-y-2">
      {stages.map((st, idx) => {
        const c = Number(st.count || 0);
        const pct = Math.max(4, Math.round((c / top) * 100));
        return (
          <div key={idx} className="p-2.5 rounded-xl border border-slate-200 bg-white space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">{st.stage}</span>
              <span className="font-extrabold text-blue-700">{c}</span>
            </div>
            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};
