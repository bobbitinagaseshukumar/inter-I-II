import React, { useState } from 'react';
import { ChartContainer } from './ChartContainer';

/**
 * Reusable Responsive SVG Bar Chart
 * Supports: Single Bar, Grouped Bar, Stacked Bar, and Horizontal orientations.
 */
export const BarChart = ({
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
  horizontal = false,
  stacked = false,
  showGrid = true,
  yAxisFormatter = (v) => v,
  className = '',
  accessibleSummary,
}) => {
  const [hoveredData, setHoveredData] = useState(null);

  if (!data || data.length === 0) {
    empty = true;
  }

  const padding = horizontal
    ? { top: 20, right: 30, bottom: 25, left: 80 }
    : { top: 20, right: 30, bottom: 40, left: 50 };

  const viewBoxWidth = 600;
  const viewBoxHeight = height;
  const plotWidth = viewBoxWidth - padding.left - padding.right;
  const plotHeight = viewBoxHeight - padding.top - padding.bottom;

  // Compute maximum totals
  let maxVal = 0;
  if (data && data.length > 0) {
    if (stacked) {
      maxVal = Math.max(
        ...data.map((d) =>
          series.reduce((sum, s) => sum + (Number(d[s.key]) || 0), 0)
        )
      );
    } else {
      maxVal = Math.max(
        ...data.flatMap((d) =>
          series.map((s) => Number(d[s.key]) || 0)
        )
      );
    }
  }
  const yMax = maxVal <= 0 ? 10 : Math.ceil(maxVal * 1.15);

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((pct) => ({
    pct,
    value: Math.round(pct * yMax),
  }));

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
        `${title || 'Bar chart'} with ${data.length} categories comparing ${series.map((s) => s.name).join(', ')}.`
      }
    >
      <div className="w-full h-full flex flex-col justify-between">
        <div className="relative w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
            className="w-full h-auto overflow-visible"
            style={{ maxHeight: height }}
            onMouseLeave={() => setHoveredData(null)}
          >
            {/* Horizontal Orientation (Rankings / Categories) */}
            {horizontal ? (
              <>
                {/* Vertical Gridlines */}
                {showGrid &&
                  ticks.map((t, i) => {
                    const x = padding.left + t.pct * plotWidth;
                    return (
                      <g key={`xgrid-${i}`}>
                        <line
                          x1={x}
                          y1={padding.top}
                          x2={x}
                          y2={padding.top + plotHeight}
                          stroke="#E2E8F0"
                          strokeDasharray="4 4"
                          strokeWidth="1"
                        />
                        <text
                          x={x}
                          y={padding.top + plotHeight + 15}
                          textAnchor="middle"
                          className="text-[10px] fill-slate-400 font-sans"
                        >
                          {yAxisFormatter(t.value)}
                        </text>
                      </g>
                    );
                  })}

                {/* Y-Axis baseline */}
                <line
                  x1={padding.left}
                  y1={padding.top}
                  x2={padding.left}
                  y2={padding.top + plotHeight}
                  stroke="#CBD5E1"
                  strokeWidth="1.5"
                />

                {/* Bars & Labels */}
                {data.map((item, rowIdx) => {
                  const groupHeight = plotHeight / data.length;
                  const yStart = padding.top + rowIdx * groupHeight;
                  const label = String(item[xAxisKey] || '');
                  const barThickness = Math.min(groupHeight * 0.65, 24);

                  return (
                    <g key={`hrow-${rowIdx}`}>
                      {/* Y-Axis label */}
                      <text
                        x={padding.left - 8}
                        y={yStart + groupHeight / 2 + 3}
                        textAnchor="end"
                        className="text-[10px] fill-slate-600 font-medium"
                      >
                        {label}
                      </text>

                      {/* Bar rendering (single series horizontal for clean readability) */}
                      {series.map((s) => {
                        const val = Number(item[s.key]) || 0;
                        const barWidth = (val / yMax) * plotWidth;
                        const y = yStart + (groupHeight - barThickness) / 2;

                        return (
                          <g key={`hbar-${s.key}-${rowIdx}`}>
                            <rect
                              x={padding.left}
                              y={y}
                              width={Math.max(barWidth, 2)}
                              height={barThickness}
                              fill={s.color || '#183B56'}
                              rx={3}
                              className="cursor-pointer transition-opacity duration-150 hover:opacity-80"
                              onMouseEnter={(e) =>
                                setHoveredData({
                                  label,
                                  seriesName: s.name,
                                  color: s.color,
                                  val,
                                  x: padding.left + barWidth,
                                  y: y + barThickness / 2,
                                })
                              }
                            />
                            {/* Inner/Outer Value Indicator */}
                            <text
                              x={padding.left + barWidth + 6}
                              y={y + barThickness / 2 + 3}
                              className="text-[10px] font-mono fill-slate-500 font-semibold"
                            >
                              {yAxisFormatter(val)}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  );
                })}
              </>
            ) : (
              /* Vertical Orientation (Grouped or Stacked) */
              <>
                {/* Horizontal Grid lines */}
                {showGrid &&
                  ticks.map((t, i) => {
                    const y = padding.top + plotHeight - t.pct * plotHeight;
                    return (
                      <g key={`ygrid-${i}`}>
                        <line
                          x1={padding.left}
                          y1={y}
                          x2={viewBoxWidth - padding.right}
                          y2={y}
                          stroke="#E2E8F0"
                          strokeDasharray="4 4"
                          strokeWidth="1"
                        />
                        <text
                          x={padding.left - 8}
                          y={y + 3}
                          textAnchor="end"
                          className="text-[10px] fill-slate-400 font-sans"
                        >
                          {yAxisFormatter(t.value)}
                        </text>
                      </g>
                    );
                  })}

                {/* X-Axis baseline */}
                <line
                  x1={padding.left}
                  y1={padding.top + plotHeight}
                  x2={viewBoxWidth - padding.right}
                  y2={padding.top + plotHeight}
                  stroke="#CBD5E1"
                  strokeWidth="1.5"
                />

                {/* Columns */}
                {data.map((item, colIdx) => {
                  const colWidth = plotWidth / data.length;
                  const xGroupStart = padding.left + colIdx * colWidth;
                  const label = String(item[xAxisKey] || '');

                  let currentStackedY = 0;

                  return (
                    <g key={`vcol-${colIdx}`}>
                      {/* X label */}
                      <text
                        x={xGroupStart + colWidth / 2}
                        y={padding.top + plotHeight + 18}
                        textAnchor="middle"
                        className="text-[10px] fill-slate-600 font-medium"
                      >
                        {label}
                      </text>

                      {stacked ? (
                        /* Stacked Bars */
                        series.map((s) => {
                          const val = Number(item[s.key]) || 0;
                          const barHeight = (val / yMax) * plotHeight;
                          const barWidth = Math.min(colWidth * 0.6, 32);
                          const x = xGroupStart + (colWidth - barWidth) / 2;
                          const y = padding.top + plotHeight - currentStackedY - barHeight;

                          currentStackedY += barHeight;

                          return (
                            <rect
                              key={`stacked-${s.key}-${colIdx}`}
                              x={x}
                              y={y}
                              width={barWidth}
                              height={Math.max(barHeight, 0)}
                              fill={s.color || '#183B56'}
                              rx={2}
                              className="cursor-pointer transition-opacity duration-150 hover:opacity-85"
                              onMouseEnter={() =>
                                setHoveredData({
                                  label,
                                  seriesName: s.name,
                                  color: s.color,
                                  val,
                                  x: x + barWidth / 2,
                                  y: y,
                                })
                              }
                            />
                          );
                        })
                      ) : (
                        /* Grouped Bars side-by-side */
                        series.map((s, sIdx) => {
                          const val = Number(item[s.key]) || 0;
                          const barHeight = (val / yMax) * plotHeight;
                          const totalBars = series.length;
                          const availableWidth = colWidth * 0.75;
                          const singleBarWidth = Math.min(availableWidth / totalBars, 24);
                          const startOffset = (colWidth - totalBars * singleBarWidth) / 2;
                          const x = xGroupStart + startOffset + sIdx * singleBarWidth;
                          const y = padding.top + plotHeight - barHeight;

                          return (
                            <rect
                              key={`grouped-${s.key}-${colIdx}`}
                              x={x}
                              y={y}
                              width={Math.max(singleBarWidth - 2, 3)}
                              height={Math.max(barHeight, 1)}
                              fill={s.color || '#183B56'}
                              rx={3}
                              className="cursor-pointer transition-opacity duration-150 hover:opacity-85"
                              onMouseEnter={() =>
                                setHoveredData({
                                  label,
                                  seriesName: s.name,
                                  color: s.color,
                                  val,
                                  x: x + singleBarWidth / 2,
                                  y: y,
                                })
                              }
                            />
                          );
                        })
                      )}
                    </g>
                  );
                })}
              </>
            )}
          </svg>

          {/* Floating Hover Tooltip */}
          {hoveredData && (
            <div
              className="absolute z-20 pointer-events-none bg-slate-900/95 text-white text-xs rounded-lg py-1.5 px-3 shadow-lg border border-slate-700 backdrop-blur-xs min-w-[100px] -translate-x-1/2 -translate-y-full transition-all"
              style={{
                left: `${(hoveredData.x / viewBoxWidth) * 100}%`,
                top: `${(hoveredData.y / viewBoxHeight) * 100}%`,
                marginTop: '-8px',
              }}
            >
              <div className="font-semibold text-slate-300">{hoveredData.label}</div>
              <div className="flex items-center justify-between gap-3 text-[11px] mt-0.5">
                <span className="flex items-center gap-1.5 text-slate-400">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: hoveredData.color }} />
                  {hoveredData.seriesName}:
                </span>
                <span className="font-bold text-white font-mono">
                  {yAxisFormatter(hoveredData.val)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Legend */}
        {series.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-5 pt-3 border-t border-slate-100 mt-2">
            {series.map((s) => (
              <div key={`bar-legend-${s.key}`} className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                <span className="w-3 h-2 rounded-xs" style={{ backgroundColor: s.color }} />
                <span>{s.name}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </ChartContainer>
  );
};

export const HorizontalBarChart = (props) => <BarChart {...props} horizontal={true} />;
export const GroupedBarChart = (props) => <BarChart {...props} stacked={false} />;
export const StackedBarChart = (props) => <BarChart {...props} stacked={true} />;
