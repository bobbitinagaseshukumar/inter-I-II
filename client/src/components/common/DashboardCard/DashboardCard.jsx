import React from 'react';
import { Card } from '../../ui/Card/Card';

/**
 * Standard Institutional Dashboard Metric / KPI Card
 */
export const DashboardCard = ({
  title,
  value,
  icon: Icon,
  trend,
  description,
  accentColor = '#183B56',
  action,
  onClick,
  className = '',
}) => {
  return (
    <Card
      variant={onClick ? 'interactive' : 'standard'}
      padding="md"
      onClick={onClick}
      className={`relative overflow-hidden ${className}`}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-2xs font-bold uppercase tracking-wider text-[#627386]">
            {title}
          </p>
          <div className="text-2xl font-extrabold text-[#172B3A] tracking-tight">
            {value}
          </div>
        </div>

        {Icon && (
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: `${accentColor}15`, color: accentColor }}
          >
            <Icon className="w-5 h-5" aria-hidden="true" />
          </div>
        )}
      </div>

      {(trend || description || action) && (
        <div className="mt-3 pt-3 border-t border-[#EEF2F6] flex items-center justify-between text-xs">
          {trend ? (
            <span
              className={`font-semibold flex items-center gap-1 ${
                trend.positive ? 'text-[#21865B]' : trend.negative ? 'text-[#C84C4C]' : 'text-[#627386]'
              }`}
            >
              {trend.text || trend}
            </span>
          ) : description ? (
            <span className="text-[#627386] truncate">{description}</span>
          ) : null}

          {action && <div className="ml-auto">{action}</div>}
        </div>
      )}
    </Card>
  );
};

export default DashboardCard;
