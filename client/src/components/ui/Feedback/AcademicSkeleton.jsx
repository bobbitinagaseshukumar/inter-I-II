import React from 'react';

/**
 * Academic Skeleton Loaders
 * Features realistic layout placeholders with shimmering gradients.
 */
export const TableSkeleton = ({ rows = 5, cols = 4, className = '' }) => {
  return (
    <div className={`w-full rounded-xl border border-slate-200 overflow-hidden bg-white p-4 space-y-3 ${className}`}>
      {/* Header bar skeleton */}
      <div className="flex gap-4 border-b border-slate-100 pb-3">
        {Array.from({ length: cols }).map((_, i) => (
          <div key={`th-skel-${i}`} className="h-4 bg-slate-200 rounded motion-skeleton-shimmer flex-1" />
        ))}
      </div>
      {/* Rows */}
      {Array.from({ length: rows }).map((_, r) => (
        <div key={`tr-skel-${r}`} className="flex gap-4 py-2 border-b border-slate-50 last:border-none">
          {Array.from({ length: cols }).map((_, c) => (
            <div
              key={`td-skel-${r}-${c}`}
              className="h-3.5 bg-slate-100 rounded motion-skeleton-shimmer"
              style={{ flex: c === 0 ? 0.6 : 1 }}
            />
          ))}
        </div>
      ))}
    </div>
  );
};

export const ChartSkeleton = ({ height = 280, className = '' }) => {
  return (
    <div
      className={`w-full rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between ${className}`}
      style={{ height }}
    >
      <div className="space-y-2">
        <div className="h-4 bg-slate-200 rounded w-1/3 motion-skeleton-shimmer" />
        <div className="h-3 bg-slate-100 rounded w-1/2 motion-skeleton-shimmer" />
      </div>

      <div className="flex items-end gap-3 h-36 pt-4">
        {[40, 65, 80, 50, 95, 70, 85].map((pct, i) => (
          <div
            key={`bar-skel-${i}`}
            className="flex-1 bg-slate-200/80 rounded-t motion-skeleton-shimmer"
            style={{ height: `${pct}%` }}
          />
        ))}
      </div>
    </div>
  );
};

export const CardSkeleton = ({ className = '' }) => {
  return (
    <div className={`p-5 rounded-xl border border-slate-200 bg-white shadow-xs space-y-3 ${className}`}>
      <div className="flex items-center justify-between">
        <div className="h-4 bg-slate-200 rounded w-28 motion-skeleton-shimmer" />
        <div className="w-8 h-8 rounded-lg bg-slate-100 motion-skeleton-shimmer" />
      </div>
      <div className="h-8 bg-slate-200 rounded w-20 motion-skeleton-shimmer" />
      <div className="h-3 bg-slate-100 rounded w-36 motion-skeleton-shimmer" />
    </div>
  );
};
