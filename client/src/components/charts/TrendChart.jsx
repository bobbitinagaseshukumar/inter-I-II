import React from 'react';
import { ChartContainer } from './ChartContainer';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

/**
 * Reusable Mini Trend Chart (Sparkline)
 * Fits cleanly inside compact KPI cards or table cells.
 */
export const TrendChart = ({
  data = [],
  dataKey = 'value',
  color = '#183B56',
  width = 100,
  height = 36,
  showArea = true,
  positive = null, // true = green, false = red, null = default color
}) => {
  if (!data || data.length < 2) {
    return <div className="h-9 w-24 bg-slate-100 rounded animate-pulse" />;
  }

  const strokeColor =
    positive === true ? '#21865B' : positive === false ? '#C84C4C' : color;

  const values = data.map((d) => Number(d[dataKey]) || 0);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const points = values.map((val, i) => {
    const x = (i / (values.length - 1)) * width;
    const y = height - ((val - min) / range) * (height - 6) - 3;
    return `${x},${y}`;
  });

  const pathD = `M ${points.join(' L ')}`;
  const areaD = `${pathD} L ${width},${height} L 0,${height} Z`;

  return (
    <svg width={width} height={height} className="overflow-visible">
      <defs>
        <linearGradient id={`trend-grad-${strokeColor.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.25" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      {showArea && (
        <path
          d={areaD}
          fill={`url(#trend-grad-${strokeColor.replace('#', '')})`}
        />
      )}
      <path
        d={pathD}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/**
 * Reusable Comparison Bar / Progress Chart
 * Compares actual value against target / budget / maximum.
 */
export const ComparisonChart = ({
  title,
  subtitle,
  items = [], // Array<{ label, current, target, unit, max }>
  height = 240,
  loading = false,
  empty = false,
  error = null,
  className = '',
}) => {
  return (
    <ChartContainer
      title={title}
      subtitle={subtitle}
      height={height}
      loading={loading}
      empty={empty || items.length === 0}
      error={error}
      className={className}
    >
      <div className="space-y-4 py-2 w-full">
        {items.map((item, idx) => {
          const max = item.max || Math.max(item.current, item.target) * 1.1 || 100;
          const currentPct = Math.min(Math.round((item.current / max) * 100), 100);
          const targetPct = Math.min(Math.round((item.target / max) * 100), 100);
          const isMet = item.current >= item.target;

          return (
            <div key={`comp-item-${idx}`} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">{item.label}</span>
                <div className="flex items-center gap-3 font-mono text-[11px]">
                  <span className="text-slate-500">
                    Target: <strong className="text-slate-700">{item.target}{item.unit || ''}</strong>
                  </span>
                  <span className={isMet ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'}>
                    Actual: {item.current}{item.unit || ''}
                  </span>
                </div>
              </div>

              {/* Stacked relative bar */}
              <div className="relative w-full h-3.5 bg-slate-100 rounded-full overflow-hidden">
                {/* Current progress */}
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isMet ? 'bg-emerald-600' : 'bg-amber-500'
                  }`}
                  style={{ width: `${currentPct}%` }}
                />
                {/* Target Marker Pin */}
                <div
                  className="absolute top-0 bottom-0 w-1 bg-slate-900 z-10 -ml-0.5"
                  style={{ left: `${targetPct}%` }}
                  title={`Target: ${item.target}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </ChartContainer>
  );
};
