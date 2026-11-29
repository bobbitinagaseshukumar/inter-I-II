import React from 'react';
import {
  UserPlus,
  UserCheck,
  CreditCard,
  Megaphone,
  FileSpreadsheet,
  Calendar,
  BookOpen,
  ArrowRight,
} from 'lucide-react';

/**
 * Reusable Quick Action Card & Grid
 * Provides fast 1-click administrative operation triggers for dashboard modules.
 */
export const QuickActionCard = ({
  title,
  description,
  icon: Icon = UserCheck,
  badge,
  disabled = false,
  onClick,
  className = '',
}) => {
  return (
    <div
      onClick={!disabled ? onClick : undefined}
      className={`group relative p-4 rounded-xl border transition-all flex flex-col justify-between ${
        disabled
          ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed opacity-75'
          : 'bg-white border-slate-200/90 text-slate-900 hover:border-indigo-300 hover:shadow-md cursor-pointer hover:-translate-y-0.5'
      } ${className}`}
      role="button"
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick?.();
        }
      }}
    >
      <div>
        <div className="flex items-center justify-between mb-3">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
              disabled
                ? 'bg-slate-200 text-slate-400'
                : 'bg-indigo-50 text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white'
            }`}
          >
            <Icon className="w-5 h-5" />
          </div>
          {badge && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              {badge}
            </span>
          )}
        </div>

        <h4 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
          {title}
        </h4>
        {description && (
          <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
            {description}
          </p>
        )}
      </div>

      <div className="mt-4 pt-2 flex items-center justify-between text-xs font-semibold text-indigo-600 group-hover:text-indigo-800">
        <span>{disabled ? 'Unavailable' : 'Launch Action'}</span>
        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
      </div>
    </div>
  );
};

export const QuickActionGrid = ({ children, className = '' }) => {
  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 ${className}`}>
      {children}
    </div>
  );
};
