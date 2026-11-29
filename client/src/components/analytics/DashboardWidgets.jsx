import React from 'react';
import {
  Calendar,
  Clock,
  ChevronRight,
  AlertTriangle,
  FileText,
  CreditCard,
  UserCheck,
  Award,
} from 'lucide-react';
import { StatusBadge } from '../ui/Badge';
import { ProgressBar } from '../ui/Feedback';

/**
 * Base Widget Card Wrapper
 */
export const WidgetCard = ({
  title,
  subtitle,
  icon: Icon,
  actionText,
  onAction,
  loading = false,
  empty = false,
  emptyMessage = 'No items found in this section.',
  error = null,
  children,
  className = '',
}) => {
  return (
    <div
      className={`bg-white rounded-xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between transition-all hover:shadow-sm ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
        <div className="flex items-center gap-2.5">
          {Icon && (
            <div className="w-7 h-7 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center">
              <Icon className="w-4 h-4" />
            </div>
          )}
          <div>
            <h4 className="text-sm font-bold text-slate-900 tracking-tight">{title}</h4>
            {subtitle && <p className="text-[11px] text-slate-400">{subtitle}</p>}
          </div>
        </div>

        {actionText && (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition"
          >
            <span>{actionText}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Content */}
      <div className="flex-1">
        {loading ? (
          <div className="space-y-3 animate-pulse py-2">
            <div className="h-4 bg-slate-200 rounded w-3/4" />
            <div className="h-4 bg-slate-200 rounded w-1/2" />
            <div className="h-4 bg-slate-200 rounded w-5/6" />
          </div>
        ) : error ? (
          <div className="text-center py-6 text-red-500 text-xs">
            Failed to load widget data.
          </div>
        ) : empty ? (
          <div className="text-center py-8 text-slate-400 text-xs">
            {emptyMessage}
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
};

/**
 * 1. Recent Activity Widget
 */
export const RecentActivityWidget = ({
  activities = [],
  onViewAll,
  className = '',
}) => {
  return (
    <WidgetCard
      title="Recent Platform Activity"
      subtitle="Audit log of administrative actions"
      icon={Clock}
      actionText="Full Log"
      onAction={onViewAll}
      empty={activities.length === 0}
      className={className}
    >
      <div className="space-y-3.5">
        {activities.slice(0, 4).map((item) => (
          <div key={item.id} className="flex items-start justify-between gap-3 text-xs">
            <div className="space-y-0.5">
              <p className="font-semibold text-slate-800 leading-snug">{item.title}</p>
              <p className="text-[11px] text-slate-500">
                <span className="font-medium text-slate-600">{item.actor}</span> • {item.category}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1 flex-shrink-0">
              <StatusBadge status={item.type || 'active'} size="sm" />
              <span className="text-[10px] text-slate-400">{item.time}</span>
            </div>
          </div>
        ))}
      </div>
    </WidgetCard>
  );
};

/**
 * 2. Upcoming Events Widget
 */
export const UpcomingEventsWidget = ({
  events = [],
  onViewCalendar,
  className = '',
}) => {
  return (
    <WidgetCard
      title="Upcoming Institutional Events"
      subtitle="Academic calendar & official dates"
      icon={Calendar}
      actionText="Calendar"
      onAction={onViewCalendar}
      empty={events.length === 0}
      className={className}
    >
      <div className="space-y-3">
        {events.slice(0, 3).map((event) => (
          <div
            key={event.id}
            className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition"
          >
            <div className="w-10 h-10 rounded-md bg-indigo-50 border border-indigo-100 flex flex-col items-center justify-center text-indigo-700 flex-shrink-0">
              <span className="text-[10px] font-bold uppercase leading-none">
                {event.date.split(' ')[0]}
              </span>
              <span className="text-xs font-extrabold font-mono leading-none mt-0.5">
                {event.date.split(' ')[1]?.replace(',', '')}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-slate-800 truncate">{event.title}</p>
              <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <span>{event.time}</span> • <span>{event.venue}</span>
              </p>
            </div>
            {event.badge && (
              <span className="text-[10px] font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-100 flex-shrink-0">
                {event.badge}
              </span>
            )}
          </div>
        ))}
      </div>
    </WidgetCard>
  );
};

/**
 * 3. Upcoming Deadlines Widget
 */
export const UpcomingDeadlinesWidget = ({
  deadlines = [],
  onViewAll,
  className = '',
}) => {
  return (
    <WidgetCard
      title="Upcoming Academic Deadlines"
      subtitle="Fees, submissions & renewals"
      icon={AlertTriangle}
      actionText="All Tasks"
      onAction={onViewAll}
      empty={deadlines.length === 0}
      className={className}
    >
      <div className="space-y-2.5">
        {deadlines.slice(0, 3).map((d) => (
          <div
            key={d.id}
            className="flex items-center justify-between p-2.5 rounded-lg border border-slate-100 text-xs"
          >
            <div>
              <p className="font-semibold text-slate-800">{d.title}</p>
              <p className="text-[11px] text-slate-400">Due: {d.dueDate}</p>
            </div>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                d.critical
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}
            >
              {d.remainingDays} days left
            </span>
          </div>
        ))}
      </div>
    </WidgetCard>
  );
};

/**
 * 4. Attendance Overview Widget
 */
export const AttendanceOverviewWidget = ({
  overallRate = 92.4,
  presentCount = 1140,
  totalStudents = 1234,
  onViewDetails,
  className = '',
}) => {
  return (
    <WidgetCard
      title="Today's Attendance Overview"
      subtitle="College-wide biometric roll summary"
      icon={UserCheck}
      actionText="Detailed Roster"
      onAction={onViewDetails}
      className={className}
    >
      <div className="space-y-4">
        <div className="flex items-baseline justify-between">
          <div>
            <span className="text-3xl font-extrabold text-slate-900 font-mono">
              {overallRate}%
            </span>
            <span className="text-xs text-slate-500 ml-2 font-medium">Daily Average</span>
          </div>
          <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
            Optimal
          </span>
        </div>

        <ProgressBar
          value={overallRate}
          max={100}
          variant={overallRate >= 85 ? 'success' : overallRate >= 75 ? 'warning' : 'danger'}
        />

        <div className="grid grid-cols-2 gap-2 text-center text-xs pt-1">
          <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
            <span className="text-[10px] text-slate-500 uppercase">Present</span>
            <p className="text-sm font-bold text-slate-800 font-mono">{presentCount}</p>
          </div>
          <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
            <span className="text-[10px] text-slate-500 uppercase">Absent</span>
            <p className="text-sm font-bold text-red-600 font-mono">
              {totalStudents - presentCount}
            </p>
          </div>
        </div>
      </div>
    </WidgetCard>
  );
};
