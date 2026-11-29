import React from 'react';
import { Calendar } from 'lucide-react';
import { DateInput } from '../Input/DateInput';

/**
 * Standard Date Range Selector with Start and End Dates
 */
export const DateRangeFilter = ({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  className = '',
}) => {
  return (
    <div className={`flex flex-col sm:flex-row items-center gap-2 text-xs ${className}`}>
      <div className="flex-1 w-full">
        <DateInput
          label="Start Date"
          size="sm"
          value={startDate}
          onChange={(e) => onStartDateChange?.(e.target.value)}
        />
      </div>
      <span className="text-[#8898AA] font-medium hidden sm:inline-block pt-5">to</span>
      <div className="flex-1 w-full">
        <DateInput
          label="End Date"
          size="sm"
          value={endDate}
          onChange={(e) => onEndDateChange?.(e.target.value)}
        />
      </div>
    </div>
  );
};

export default DateRangeFilter;
