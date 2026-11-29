import React from 'react';
import { ArrowUpRight, ArrowDownRight, Minus, AlertCircle } from 'lucide-react';
import { TrendChart } from '../charts/TrendChart';

/**
 * Enterprise Academic KPI Card
 * Displays primary metric, percentage changes, contextual badges,
 * optional mini-sparkline trend, and accessibility summaries.
 * 
 * Supports variants: 'count', 'currency', 'percentage', 'growth', 'pending', 'average'.
 */
export const KpiCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  variant = 'count',
  changePercent = null,
  changePeriod = 'vs last term',
  trendData = null,
  inverseTrend = false, // If true, an increase is considered negative (e.g. pending fees, complaints, dropouts)
  loading = false,
  error = null,
  className = '',
  onClick,
}) => {
  if (loading) {
    return (
      <div className={`bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs animate-pulse ${className}`}>
        <div className="flex items-center justify-between mb-3">
          <div className="h-4 bg-slate-200 rounded w-28" />
          <div className="w-9 h-9 bg-slate-200 rounded-lg" />
        </div>
        <div className="h-8 bg-slate-200 rounded w-20 mb-2" />
        <div className="h-3 bg-slate-200 rounded w-36" />
      </div>
    );
  }

  if (error) {
    return (
      <div className={`bg-red-50/40 rounded-xl border border-red-200 p-5 text-red-700 ${className}`}>
        <div className="flex items-center gap-2 mb-1">
          <AlertCircle className="w-4 h-4 text-red-500" />
          <span className="text-xs font-semibold uppercase">{title}</span>
        </div>
        <p className="text-xs text-red-600">Metric calculation unavailable</p>
      </div>
    );
  }

  // Determine trend positivity
  let isPositive = null;
  if (changePercent !== null && changePercent !== undefined) {
    if (changePercent > 0) {
      isPositive = !inverseTrend;
    } else if (changePercent < 0) {
      isPositive = inverseTrend;
    }
  }

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs transition-all hover:shadow-md flex flex-col justify-between ${
        onClick ? 'cursor-pointer hover:border-indigo-300' : ''
      } ${className}`}
      role="region"
      aria-label={`${title}: ${value}`}
    >
      <div>
        {/* Top Header */}
        <div className="flex items-center justify-between gap-3 mb-2">
          <span className="text-xs font-semibold text-slate-500 tracking-wide uppercase">
            {title}
          </span>
          {Icon && (
            <div className="w-9 h-9 rounded-lg bg-indigo-50/80 text-indigo-700 flex items-center justify-center flex-shrink-0">
              <Icon className="w-5 h-5" />
            </div>
          )}
        </div>

        {/* Primary Metric Value */}
        <div className="flex items-baseline justify-between gap-2 my-1">
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight font-mono">
            {value !== undefined && value !== null ? value : '—'}
          </div>

          {/* Optional Embedded Sparkline Trend */}
          {trendData && trendData.length > 1 && (
            <div className="hidden sm:block">
              <TrendChart
                data={trendData}
                positive={isPositive}
                width={80}
                height={28}
              />
            </div>
          )}
        </div>
      </div>

      {/* Footer / Trend Indication */}
      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
        {changePercent !== null && changePercent !== undefined ? (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-bold text-[11px] ${
                isPositive === true
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : isPositive === false
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {changePercent > 0 ? (
                <ArrowUpRight className="w-3.5 h-3.5" />
              ) : changePercent < 0 ? (
                <ArrowDownRight className="w-3.5 h-3.5" />
              ) : (
                <Minus className="w-3.5 h-3.5" />
              )}
              <span>{Math.abs(changePercent)}%</span>
            </span>
            <span className="text-slate-500 text-[11px]">{changePeriod}</span>
          </div>
        ) : subtitle ? (
          <span className="text-slate-500 text-[11px]">{subtitle}</span>
        ) : (
          <span className="text-slate-400 text-[11px]">Up to date</span>
        )}
      </div>
    </div>
  );
};
