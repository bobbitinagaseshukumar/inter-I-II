import React from 'react';
import { AlertCircle, BarChart3, RefreshCw } from 'lucide-react';

/**
 * Universal Chart Container Wrapper
 * Handles loading, empty, and error states, accessibility labels,
 * responsive aspect ratio, header, and legends.
 */
export const ChartContainer = ({
  title,
  subtitle,
  dateRange,
  height = 320,
  loading = false,
  empty = false,
  error = null,
  emptyMessage = 'No visual analytics data available for the selected period.',
  onRetry,
  action,
  children,
  className = '',
  accessibleSummary,
}) => {
  return (
    <div
      className={`bg-white rounded-xl border border-slate-200/80 shadow-sm p-5 flex flex-col justify-between transition-all ${className}`}
      role="region"
      aria-label={title || 'Chart visualization'}
    >
      {/* Header section */}
      {(title || subtitle || dateRange || action) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 mb-4">
          <div>
            {title && (
              <h3 className="text-base font-semibold text-slate-900 tracking-tight flex items-center gap-2">
                <span>{title}</span>
              </h3>
            )}
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
            )}
          </div>
          <div className="flex items-center gap-3 self-start sm:self-auto">
            {dateRange && (
              <span className="text-[11px] font-medium text-slate-400 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-md">
                {dateRange}
              </span>
            )}
            {action}
          </div>
        </div>
      )}

      {/* Screen reader text alternative */}
      {accessibleSummary && (
        <p className="sr-only" aria-live="polite">
          {accessibleSummary}
        </p>
      )}

      {/* Chart Canvas Area */}
      <div
        className="w-full relative flex items-center justify-center overflow-hidden"
        style={{ minHeight: height }}
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 text-slate-400 py-8 animate-pulse">
            <div className="w-10 h-10 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
            <span className="text-xs font-medium text-slate-500">Preparing analytics rendering...</span>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center text-center p-6 bg-red-50/50 rounded-lg border border-red-100 max-w-sm">
            <AlertCircle className="w-8 h-8 text-red-500 mb-2" />
            <h4 className="text-sm font-semibold text-slate-900">Failed to render visualization</h4>
            <p className="text-xs text-slate-500 mt-1 mb-3">
              {typeof error === 'string' ? error : 'An unexpected error occurred while parsing chart metrics.'}
            </p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 bg-white border border-indigo-200 px-3 py-1.5 rounded-md shadow-xs transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Rendering</span>
              </button>
            )}
          </div>
        ) : empty ? (
          <div className="flex flex-col items-center justify-center text-center p-6 text-slate-400">
            <BarChart3 className="w-10 h-10 text-slate-300 mb-2" />
            <p className="text-xs text-slate-500 max-w-xs">{emptyMessage}</p>
          </div>
        ) : (
          <div className="w-full h-full">{children}</div>
        )}
      </div>
    </div>
  );
};
