import React from 'react';
import { Star, Clock, Pin, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

/**
 * Reusable Recently Visited Pages & Favorites Bar
 */
export const QuickAccessBar = ({
  recentPages = [
    { label: 'Component Lab', path: '/development/components' },
    { label: 'Analytics Engine', path: '/development/analytics' },
    { label: 'Layout Shells', path: '/development/layouts' },
  ],
  favoritePages = [
    { label: 'Principal Overview', path: '/dashboard/principal' },
    { label: 'Student Admissions', path: '/dashboard' },
  ],
  onToggleFavorite,
  className = '',
}) => {
  return (
    <div
      className={`bg-white rounded-xl border border-slate-200/80 p-3 shadow-xs flex flex-wrap items-center justify-between gap-4 text-xs ${className}`}
    >
      {/* Recents */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" />
          <span>Recently Opened:</span>
        </span>
        <div className="flex items-center gap-1.5 flex-wrap">
          {recentPages.map((page, idx) => (
            <Link
              key={`rec-page-${idx}`}
              to={page.path}
              className="text-slate-700 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 px-2.5 py-1 rounded-md font-medium transition"
            >
              {page.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Favorites */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[11px] font-bold text-amber-500 uppercase tracking-wider flex items-center gap-1">
          <Star className="w-3.5 h-3.5 fill-amber-400" />
          <span>Pinned Favorites:</span>
        </span>
        <div className="flex items-center gap-1.5 flex-wrap">
          {favoritePages.map((page, idx) => (
            <Link
              key={`fav-page-${idx}`}
              to={page.path}
              className="text-slate-700 bg-amber-50 border border-amber-200/60 hover:bg-amber-100 px-2.5 py-1 rounded-md font-medium transition"
            >
              {page.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};
