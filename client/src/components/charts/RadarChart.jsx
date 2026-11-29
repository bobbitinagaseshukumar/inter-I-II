import React, { useState } from 'react';
import { ChartContainer } from './ChartContainer';

/**
 * Reusable Radar / Spider Chart Foundation
 * Ideal for multi-dimensional academic assessments:
 * (Attendance, Assignments, Practicals, Discipline, Extracurricular, Unit Tests)
 */
export const RadarChart = ({
  data = [],
  metricKey = 'subject',
  series = [
    { key: 'A', name: 'Student Metric', color: '#183B56' },
    { key: 'B', name: 'Class Average', color: '#C49A45' },
  ],
  maxScore = 100,
  title,
  subtitle,
  dateRange,
  height = 320,
  loading = false,
  empty = false,
  error = null,
  className = '',
  accessibleSummary,
}) => {
  const [hoveredPoint, setHoveredPoint] = useState(null);

  if (!data || data.length === 0) {
    empty = true;
  }

  const size = 320;
  const center = size / 2;
  const radius = center - 45;
  const totalAxes = data.length;

  const getCoordinates = (value, axisIndex) => {
    const angle = (Math.PI * 2 / totalAxes) * axisIndex - Math.PI / 2;
    const distance = (value / maxScore) * radius;
    return {
      x: center + distance * Math.cos(angle),
      y: center + distance * Math.sin(angle),
    };
  };

  // Generate web rings
  const rings = [0.25, 0.5, 0.75, 1.0];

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
      accessibleSummary={accessibleSummary || `Radar evaluation comparing ${series.map(s => s.name).join(' vs ')} across ${totalAxes} academic parameters.`}
    >
      <div className="w-full h-full flex flex-col items-center justify-center">
        <div className="relative w-[300px] h-[300px]">
          <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full overflow-visible">
            {/* Concentric Web Polygons */}
            {rings.map((ringPct, rIdx) => {
              const points = data
                .map((_, i) => {
                  const { x, y } = getCoordinates(ringPct * maxScore, i);
                  return `${x},${y}`;
                })
                .join(' ');
              return (
                <polygon
                  key={`ring-${rIdx}`}
                  points={points}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeDasharray={rIdx < 3 ? '3 3' : 'none'}
                  strokeWidth="1"
                />
              );
            })}

            {/* Radial Spokes & Category Labels */}
            {data.map((item, i) => {
              const { x, y } = getCoordinates(maxScore, i);
              const angle = (Math.PI * 2 / totalAxes) * i - Math.PI / 2;
              const labelDistance = radius + 22;
              const labelX = center + labelDistance * Math.cos(angle);
              const labelY = center + labelDistance * Math.sin(angle);

              return (
                <g key={`axis-${i}`}>
                  <line
                    x1={center}
                    y1={center}
                    x2={x}
                    y2={y}
                    stroke="#CBD5E1"
                    strokeWidth="1"
                  />
                  <text
                    x={labelX}
                    y={labelY}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="text-[10px] fill-slate-600 font-medium"
                  >
                    {item[metricKey]}
                  </text>
                </g>
              );
            })}

            {/* Series Polygons */}
            {series.map((s) => {
              const points = data
                .map((d, i) => {
                  const val = Number(d[s.key]) || 0;
                  const { x, y } = getCoordinates(val, i);
                  return `${x},${y}`;
                })
                .join(' ');

              return (
                <g key={`radar-series-${s.key}`}>
                  <polygon
                    points={points}
                    fill={s.color}
                    fillOpacity="0.2"
                    stroke={s.color}
                    strokeWidth="2"
                    className="transition-all duration-200"
                  />
                  {/* Points */}
                  {data.map((d, i) => {
                    const val = Number(d[s.key]) || 0;
                    const { x, y } = getCoordinates(val, i);
                    return (
                      <circle
                        key={`pt-${s.key}-${i}`}
                        cx={x}
                        cy={y}
                        r="4"
                        fill="#FFFFFF"
                        stroke={s.color}
                        strokeWidth="2"
                        className="cursor-pointer hover:scale-125 transition-transform"
                        onMouseEnter={() =>
                          setHoveredPoint({
                            subject: d[metricKey],
                            seriesName: s.name,
                            val,
                            x,
                            y,
                            color: s.color,
                          })
                        }
                        onMouseLeave={() => setHoveredPoint(null)}
                      />
                    );
                  })}
                </g>
              );
            })}
          </svg>

          {/* Hover Tooltip */}
          {hoveredPoint && (
            <div
              className="absolute z-20 pointer-events-none bg-slate-900/95 text-white text-xs rounded-lg py-1 px-2.5 shadow-lg border border-slate-700 -translate-x-1/2 -translate-y-full"
              style={{
                left: `${(hoveredPoint.x / size) * 100}%`,
                top: `${(hoveredPoint.y / size) * 100}%`,
                marginTop: '-8px',
              }}
            >
              <span className="font-semibold">{hoveredPoint.subject}</span>
              <div className="text-[11px] text-slate-300 font-mono">
                {hoveredPoint.seriesName}: {hoveredPoint.val} / {maxScore}
              </div>
            </div>
          )}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center justify-center gap-5 pt-3 border-t border-slate-100 mt-2">
          {series.map((s) => (
            <div key={`radar-legend-${s.key}`} className="flex items-center gap-2 text-xs text-slate-600 font-medium">
              <span className="w-3 h-1.5 rounded-sm" style={{ backgroundColor: s.color }} />
              <span>{s.name}</span>
            </div>
          ))}
        </div>
      </div>
    </ChartContainer>
  );
};
