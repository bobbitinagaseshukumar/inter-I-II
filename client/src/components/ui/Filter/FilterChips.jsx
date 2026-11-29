import React from 'react';
import { X, RotateCcw } from 'lucide-react';

/**
 * Filter Chips Component displaying active query facets with dismiss buttons
 */
export const FilterChips = ({
  filters = [], // Array of { key: string, label: string, value: string }
  onRemove,
  onClearAll,
  className = '',
}) => {
  if (!filters || filters.length === 0) return null;

  return (
    <div className={`flex flex-wrap items-center gap-1.5 text-xs ${className}`}>
      <span className="text-2xs font-bold uppercase tracking-wider text-[#8898AA] mr-1">
        Active Filters:
      </span>

      {filters.map((f) => (
        <span
          key={f.key}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EEF5FA] text-[#183B56] font-medium border border-[#DCEAF3] text-xs select-none"
        >
          <span className="text-[#627386]">{f.label}:</span>
          <span className="font-semibold">{f.value}</span>
          {onRemove && (
            <button
              type="button"
              onClick={() => onRemove(f.key)}
              className="text-[#8898AA] hover:text-[#C84C4C] focus:outline-none p-0.5"
              aria-label={`Remove filter ${f.label}`}
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </span>
      ))}

      {onClearAll && filters.length > 1 && (
        <button
          type="button"
          onClick={onClearAll}
          className="text-2xs text-[#C84C4C] hover:underline font-semibold ml-1.5 flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" />
          Clear all
        </button>
      )}
    </div>
  );
};

export default FilterChips;
