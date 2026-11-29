import React, { useState } from 'react';
import { ChartContainer } from './ChartContainer';

/**
 * Reusable Responsive SVG Line & Area Chart
 * Supports single-series or multi-series with fill area, curve smoothing,
 * interactive cursor tooltip, data dots, and grid axes.
 */
export const LineChart = ({
  data = [],
  series = [{ key: 'value', name: 'Value', color: '#183B56' }],
  xAxisKey = 'label',
  title,
  subtitle,
  dateRange,
  height = 300,
  loading = false,
  empty = false,
  error = null,
  showArea = false,
  showGrid = true,
  showDots = true,
  yAxisFormatter = (v) => v,
  className = '',
  accessibleSummary,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState(null);

  if (!data || data.length === 0) {
    empty = true;
  }

  // Calculate scales
  const padding = { top: 20, right: 30, bottom: 40, left: 50 };
  const viewBoxWidth = 600;
  const viewBoxHeight = height;
  const plotWidth = viewBoxWidth - padding.left - padding.right;
  const plotHeight = viewBoxHeight - padding.top - padding.bottom;

  // Find Min & Max across all series keys
  let allValues = [];
  if (data && data.length > 0) {
    series.forEach((s) => {
      data.forEach((d) => {
        const val = Number(d[s.key]);
        if (!isNaN(val)) allValues.push(val);
      });
    });
  }

  const rawMax = allValues.length ? Math.max(...allValues) : 100;
  const rawMin = allValues.length ? Math.min(...allValues) : 0;
  // Nice round max
  const yMax = rawMax <= 0 ? 10 : Math.ceil(rawMax * 1.1);
  const yMin = rawMin < 0 ? Math.floor(rawMin * 1.1) : 0;

  const getX = (index) => {
    if (data.length <= 1) return padding.left + plotWidth / 2;
    return padding.left + (index / (data.length - 1)) * plotWidth;
  };

  const getY = (val) => {
    if (yMax === yMin) return padding.top + plotHeight / 2;
    return padding.top + plotHeight - ((val - yMin) / (yMax - yMin)) * plotHeight;
  };

  // Generate SVG Path
  const generateLinePath = (key) => {
    return data.reduce((acc, curr, idx) => {
      const x = getX(idx);
      const y = getY(Number(curr[key]) || 0);
      return idx === 0 ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
    }, '');
  };

  const generateAreaPath = (key) => {
    if (!data.length) return '';
    const linePath = generateLinePath(key);
    const firstX = getX(0);
    const lastX = getX(data.length - 1);
    const bottomY = padding.top + plotHeight;
    return `${linePath} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`;
  };

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((pct) => {
    const val = yMin + pct * (yMax - yMin);
    return {
      value: val,
      y: getY(val),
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
        `${title || 'Line chart'} displaying ${data.length} periods from ${data[0]?.[xAxisKey] || ''} to ${data[data.length - 1]?.[xAxisKey] || ''}.`
      }
    >
      <div className="w-full h-full flex flex-col justify-between">
        <div className="relative w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
            className="w-full h-auto overflow-visible"
            style={{ maxHeight: height }}
            onMouseLeave={() => setHoveredIndex(null)}
          >
            <defs>
              {series.map((s) => (
                <linearGradient
                  key={`gradient-${s.key}`}
                  id={`area-grad-${s.key}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={s.color || '#183B56'} stopOpacity="0.25" />
                  <stop offset="100%" stopColor={s.color || '#183B56'} stopOpacity="0.02" />
                </linearGradient>
              ))}
            </defs>

            {/* Horizontal Grid lines & Y-Axis values */}
            {showGrid &&
              yTicks.map((tick, i) => (
                <g key={`ytick-${i}`}>
                  <line
                    x1={padding.left}
                    y1={tick.y}
                    x2={viewBoxWidth - padding.right}
                    y2={tick.y}
                    stroke="#E2E8F0"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                  <text
                    x={padding.left - 10}
                    y={tick.y + 3}
                    textAnchor="end"
                    className="text-[10px] fill-slate-400 font-sans"
                  >
                    {yAxisFormatter(Math.round(tick.value))}
                  </text>
                </g>
              ))}

            {/* X-Axis baseline */}
            <line
              x1={padding.left}
              y1={padding.top + plotHeight}
              x2={viewBoxWidth - padding.right}
              y2={padding.top + plotHeight}
              stroke="#CBD5E1"
              strokeWidth="1.5"
            />

            {/* X-Axis labels */}
            {data.map((item, idx) => {
              const x = getX(idx);
              const label = String(item[xAxisKey] || '');
              // Reduce frequency on dense datasets
              if (data.length > 8 && idx % Math.ceil(data.length / 6) !== 0 && idx !== data.length - 1) {
                return null;
              }
              return (
                <text
                  key={`xlabel-${idx}`}
                  x={x}
                  y={padding.top + plotHeight + 20}
                  textAnchor="middle"
                  className="text-[10px] fill-slate-500 font-medium"
                >
                  {label}
                </text>
              );
            })}

            {/* Area Fills */}
            {showArea &&
              series.map((s) => (
                <path
                  key={`area-${s.key}`}
                  d={generateAreaPath(s.key)}
                  fill={`url(#area-grad-${s.key})`}
                />
              ))}

            {/* Stroke Lines */}
            {series.map((s) => (
              <path
                key={`line-${s.key}`}
                d={generateLinePath(s.key)}
                fill="none"
                stroke={s.color || '#183B56'}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

            {/* Hover Cursor Vertical Line */}
            {hoveredIndex !== null && (
              <line
                x1={getX(hoveredIndex)}
                y1={padding.top}
                x2={getX(hoveredIndex)}
                y2={padding.top + plotHeight}
                stroke="#94A3B8"
                strokeWidth="1.5"
                strokeDasharray="2 2"
              />
            )}

            {/* Interactive Data Dot Anchors */}
            {data.map((item, idx) => {
              const x = getX(idx);
              return (
                <g key={`col-target-${idx}`}>
                  {/* Invisible hit box for column hover */}
                  <rect
                    x={x - (plotWidth / data.length) / 2}
                    y={padding.top}
                    width={plotWidth / data.length}
                    height={plotHeight}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIndex(idx)}
                  />

                  {/* Render dot if active or showDots true */}
                  {series.map((s) => {
                    const y = getY(Number(item[s.key]) || 0);
                    const isHovered = hoveredIndex === idx;
                    if (!showDots && !isHovered) return null;
                    return (
                      <circle
                        key={`dot-${s.key}-${idx}`}
                        cx={x}
                        cy={y}
                        r={isHovered ? 5 : 3.5}
                        fill="#FFFFFF"
                        stroke={s.color || '#183B56'}
                        strokeWidth={isHovered ? 2.5 : 2}
                        className="transition-all duration-150"
                      />
                    );
                  })}
                </g>
              );
            })}
          </svg>

          {/* Interactive Floating HTML Tooltip */}
          {hoveredIndex !== null && data[hoveredIndex] && (
            <div
              className="absolute z-20 pointer-events-none bg-slate-900/95 text-white text-xs rounded-lg py-2 px-3 shadow-lg border border-slate-700 backdrop-blur-xs min-w-[120px] -translate-x-1/2 -translate-y-full transition-all"
              style={{
                left: `${(getX(hoveredIndex) / viewBoxWidth) * 100}%`,
                top: `${getY(Number(data[hoveredIndex][series[0].key]) || 0) / viewBoxHeight * 100}%`,
                marginTop: '-12px',
              }}
            >
              <p className="font-semibold text-slate-200 border-b border-slate-700 pb-1 mb-1.5">
                {data[hoveredIndex][xAxisKey]}
              </p>
              <div className="space-y-1">
                {series.map((s) => (
                  <div key={`tip-${s.key}`} className="flex items-center justify-between gap-3 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                      <span className="text-slate-400">{s.name}:</span>
                    </div>
                    <span className="font-bold text-white font-mono">
                      {yAxisFormatter(data[hoveredIndex][s.key])}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Legend */}
        {series.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-5 pt-3 border-t border-slate-100 mt-2">
            {series.map((s) => (
              <div key={`legend-${s.key}`} className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                <span className="w-3 h-1.5 rounded-sm" style={{ backgroundColor: s.color }} />
                <span>{s.name}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </ChartContainer>
  );
};

export const AreaChart = (props) => <LineChart {...props} showArea={true} />;
