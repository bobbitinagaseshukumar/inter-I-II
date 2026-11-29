import React, { useState } from 'react';
import { ChartContainer } from './ChartContainer';

/**
 * Reusable Responsive SVG Pie & Donut Chart
 * Supports slice hover highlight, center summary content (for Donut),
 * custom slice colors, percentage labels, and legend.
 */
export const PieChart = ({
  data = [],
  dataKey = 'value',
  labelKey = 'label',
  colorKey = 'color',
  title,
  subtitle,
  dateRange,
  height = 300,
  donut = false,
  donutLabel = 'Total',
  donutValue,
  valueFormatter = (v) => v,
  loading = false,
  empty = false,
  error = null,
  className = '',
  accessibleSummary,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!data || data.length === 0) {
    empty = true;
  }

  const defaultColors = [
    '#183B56', // Institutional Navy
    '#21865B', // Emerald Success
    '#C49A45', // Academic Gold
    '#3277A8', // Slate Info
    '#C84C4C', // Crimson Danger
    '#8B5CF6', // Purple
  ];

  const total = data.reduce((sum, d) => sum + (Number(d[dataKey]) || 0), 0);

  // SVG dimensions
  const size = 300;
  const center = size / 2;
  const radius = center - 20;
  const innerRadius = donut ? radius * 0.6 : 0;

  // Compute slice angles (radians & coordinates)
  let cumulativeAngle = -Math.PI / 2; // Start from top 12 o'clock

  const slices = data.map((d, idx) => {
    const val = Number(d[dataKey]) || 0;
    const sliceAngle = total > 0 ? (val / total) * (2 * Math.PI) : 0;
    const startAngle = cumulativeAngle;
    const endAngle = cumulativeAngle + sliceAngle;
    cumulativeAngle += sliceAngle;

    // Outer arc endpoints
    const x1 = center + radius * Math.cos(startAngle);
    const y1 = center + radius * Math.sin(startAngle);
    const x2 = center + radius * Math.cos(endAngle);
    const y2 = center + radius * Math.sin(endAngle);

    // Inner arc endpoints (for donut)
    const x3 = center + innerRadius * Math.cos(endAngle);
    const y3 = center + innerRadius * Math.sin(endAngle);
    const x4 = center + innerRadius * Math.cos(startAngle);
    const y4 = center + innerRadius * Math.sin(startAngle);

    const largeArcFlag = sliceAngle > Math.PI ? 1 : 0;

    let pathData = '';
    if (donut) {
      pathData = `
        M ${x1} ${y1}
        A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}
        L ${x3} ${y3}
        A ${innerRadius} ${innerRadius} 0 ${largeArcFlag} 0 ${x4} ${y4}
        Z
      `;
    } else {
      pathData = `
        M ${center} ${center}
        L ${x1} ${y1}
        A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}
        Z
      `;
    }

    const percentage = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
    const color = d[colorKey] || defaultColors[idx % defaultColors.length];

    return {
      label: d[labelKey],
      value: val,
      percentage,
      color,
      pathData,
      idx,
    };
  });

  return (
    <ChartContainer
      title={title}
      subtitle={subtitle}
      dateRange={dateRange}
      height={height}
      loading={loading}
      empty={empty}
      error={error}
      className={className}
      accessibleSummary={
        accessibleSummary ||
        `${donut ? 'Donut' : 'Pie'} chart showing distribution across ${data.length} categories: ${slices.map((s) => `${s.label} (${s.percentage}%)`).join(', ')}.`
      }
    >
      <div className="w-full h-full flex flex-col md:flex-row items-center justify-center gap-6 py-2">
        {/* SVG Circle Area */}
        <div className="relative w-[220px] h-[220px] flex-shrink-0">
          <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full overflow-visible">
            {slices.map((slice) => {
              const isHovered = hoveredIdx === slice.idx;
              return (
                <path
                  key={`slice-${slice.idx}`}
                  d={slice.pathData}
                  fill={slice.color}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  className="cursor-pointer transition-transform duration-200"
                  style={{
                    transformOrigin: `${center}px ${center}px`,
                    transform: isHovered ? 'scale(1.04)' : 'scale(1)',
                    filter: isHovered ? 'drop-shadow(0 4px 6px rgba(0,0,0,0.15))' : 'none',
                  }}
                  onMouseEnter={() => setHoveredIdx(slice.idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              );
            })}
          </svg>

          {/* Donut Center Display */}
          {donut && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center p-4">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                {hoveredIdx !== null ? slices[hoveredIdx]?.label : donutLabel}
              </span>
              <span className="text-xl font-extrabold text-slate-900 tracking-tight font-mono">
                {hoveredIdx !== null
                  ? valueFormatter(slices[hoveredIdx]?.value)
                  : donutValue || valueFormatter(total)}
              </span>
              <span className="text-[10px] text-slate-500 font-medium">
                {hoveredIdx !== null ? `${slices[hoveredIdx]?.percentage}% of total` : 'Total Count'}
              </span>
            </div>
          )}
        </div>

        {/* Legend / Category Breakdown */}
        <div className="flex-1 w-full max-w-xs space-y-2">
          {slices.map((slice) => {
            const isHovered = hoveredIdx === slice.idx;
            return (
              <div
                key={`legend-row-${slice.idx}`}
                className={`flex items-center justify-between p-2 rounded-lg text-xs transition-colors cursor-pointer ${
                  isHovered ? 'bg-slate-100/80 font-semibold' : 'hover:bg-slate-50 text-slate-600'
                }`}
                onMouseEnter={() => setHoveredIdx(slice.idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="truncate max-w-[120px]">{slice.label}</span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="font-semibold text-slate-800">{valueFormatter(slice.value)}</span>
                  <span className="text-slate-400 w-10 text-right">({slice.percentage}%)</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </ChartContainer>
  );
};

export const DonutChart = (props) => <PieChart {...props} donut={true} />;
