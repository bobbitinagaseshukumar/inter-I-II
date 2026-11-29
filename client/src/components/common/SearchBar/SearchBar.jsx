import React, { useState } from 'react';
import { Search, X } from 'lucide-react';

/**
 * Standard Institutional Search Bar with Clear Button
 */
export const SearchBar = ({
  placeholder = 'Search records, students, faculties...',
  value,
  defaultValue = '',
  onChange,
  onSearch,
  onClear,
  size = 'md',
  className = '',
}) => {
  const [internalValue, setInternalValue] = useState(defaultValue);
  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;

  const handleChange = (e) => {
    if (!isControlled) setInternalValue(e.target.value);
    onChange?.(e.target.value, e);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      onSearch?.(currentValue);
    }
  };

  const handleClear = () => {
    if (!isControlled) setInternalValue('');
    onChange?.('');
    onClear?.();
  };

  const sizes = {
    sm: 'h-8 text-xs pl-8 pr-7',
    md: 'h-10 text-sm pl-9 pr-8',
    lg: 'h-12 text-base pl-11 pr-9',
  };

  return (
    <div className={`relative flex items-center w-full max-w-md ${className}`}>
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#627386]">
        <Search className="w-4 h-4" aria-hidden="true" />
      </div>

      <input
        type="search"
        value={currentValue}
        placeholder={placeholder}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        className={`
          w-full rounded-md border border-[#E1E7EC] bg-white text-[#172B3A] placeholder-[#8898AA]
          focus:outline-none focus:ring-2 focus:ring-[#EEF5FA] focus:border-[#183B56]
          transition-colors duration-150 shadow-xs
          ${sizes[size] || sizes.md}
        `}
      />

      {currentValue && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear search query"
          className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-[#8898AA] hover:text-[#172B3A] focus:outline-none"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

export default SearchBar;
