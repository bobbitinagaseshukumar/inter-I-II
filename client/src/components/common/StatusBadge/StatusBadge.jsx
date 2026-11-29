import React from 'react';

export const StatusBadge = ({
  status = 'default',
  label,
  children,
  className = '',
  dot = true,
}) => {
  const displayLabel = label || children || status;

  const statusStyles = {
    online: 'bg-emerald-50 text-emerald-700 border-emerald-200 dot-bg-emerald-500',
    offline: 'bg-rose-50 text-rose-700 border-rose-200 dot-bg-rose-500',
    checking: 'bg-amber-50 text-amber-700 border-amber-200 dot-bg-amber-500',
    pending: 'bg-amber-50 text-amber-700 border-amber-200 dot-bg-amber-500',
    active: 'bg-indigo-50 text-indigo-700 border-indigo-200 dot-bg-indigo-500',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200 dot-bg-emerald-500',
    danger: 'bg-rose-50 text-rose-700 border-rose-200 dot-bg-rose-500',
    default: 'bg-slate-100 text-slate-700 border-slate-200 dot-bg-slate-400',
  };

  const currentStyle = statusStyles[status.toLowerCase()] || statusStyles.default;
  const dotColorClass = currentStyle.split(' ').find((c) => c.startsWith('dot-bg-'))?.replace('dot-bg-', 'bg-') || 'bg-slate-400';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${currentStyle.replace(/dot-bg-\S+/g, '')} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotColorClass}`} />}
      <span>{displayLabel}</span>
    </span>
  );
};

export default StatusBadge;
