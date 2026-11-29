import React from 'react';
import { Filter, X, RotateCcw } from 'lucide-react';
import { Button } from '../Button/Button';
import { IconButton } from '../Button/IconButton';

/**
 * Institutional Filter Panel Wrapper
 */
export const FilterPanel = ({
  isOpen = false,
  onClose,
  onApply,
  onReset,
  children,
  activeCount = 0,
  className = '',
}) => {
  if (!isOpen) return null;

  return (
    <div className={`p-4 bg-white rounded-lg border border-[#E1E7EC] shadow-sm space-y-4 ${className}`}>
      <div className="flex items-center justify-between pb-2 border-b border-[#EEF2F6]">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-[#183B56]" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#172B3A]">
            Filter Records {activeCount > 0 && `(${activeCount} active)`}
          </h4>
        </div>
        {onClose && (
          <IconButton
            icon={X}
            size="xs"
            variant="ghost"
            ariaLabel="Close filter panel"
            onClick={onClose}
          />
        )}
      </div>

      <div className="space-y-4">
        {children}
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-[#EEF2F6]">
        {onReset && (
          <Button
            size="xs"
            variant="ghost"
            leftIcon={RotateCcw}
            onClick={onReset}
          >
            Reset Filters
          </Button>
        )}
        {onApply && (
          <Button
            size="xs"
            variant="primary"
            onClick={onApply}
            className="ml-auto"
          >
            Apply Filters
          </Button>
        )}
      </div>
    </div>
  );
};

export default FilterPanel;
