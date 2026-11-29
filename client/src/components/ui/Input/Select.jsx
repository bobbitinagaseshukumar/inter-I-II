import React, { forwardRef } from 'react';
import { ChevronDown } from 'lucide-react';

/**
 * Reusable Select Dropdown Component
 */
export const Select = forwardRef(({
  id,
  name,
  label,
  value,
  defaultValue,
  options = [],
  placeholder = 'Select an option',
  disabled = false,
  required = false,
  error,
  helperText,
  size = 'md',
  className = '',
  onChange,
  onBlur,
  children,
  ...props
}, ref) => {
  const selectId = id || name || `select-${Math.random().toString(36).substring(2, 9)}`;

  const sizes = {
    sm: 'px-3 py-1.5 text-xs h-8',
    md: 'px-3.5 py-2 text-sm h-10',
    lg: 'px-4 py-2.5 text-base h-12',
  };

  return (
    <div className="w-full text-left">
      {label && (
        <label
          htmlFor={selectId}
          className="block text-xs font-semibold text-[#172B3A] mb-1.5 uppercase tracking-wider"
        >
          {label}
          {required && <span className="text-[#C84C4C] ml-1" aria-hidden="true">*</span>}
        </label>
      )}

      <div className="relative rounded-md shadow-xs">
        <select
          ref={ref}
          id={selectId}
          name={name}
          value={value}
          defaultValue={defaultValue}
          disabled={disabled}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${selectId}-error` : helperText ? `${selectId}-helper` : undefined}
          onChange={onChange}
          onBlur={onBlur}
          className={`
            w-full appearance-none rounded-md border font-sans pr-9 transition-all duration-150
            bg-white text-[#172B3A] cursor-pointer
            focus:outline-none focus:ring-2 focus:ring-offset-0
            disabled:bg-[#F0F3F6] disabled:text-[#8898AA] disabled:cursor-not-allowed
            ${error
              ? 'border-[#C84C4C] focus:border-[#C84C4C] focus:ring-[#FDF1F1]'
              : 'border-[#E1E7EC] hover:border-[#CBD5E1] focus:border-[#183B56] focus:ring-[#EEF5FA]'
            }
            ${sizes[size] || sizes.md}
            ${className}
          `}
          {...props}
        >
          {placeholder && <option value="" disabled>{placeholder}</option>}
          {options.length > 0
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>

        <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-[#627386]">
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>

      {error ? (
        <p id={`${selectId}-error`} className="mt-1 text-xs text-[#C84C4C] font-medium" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p id={`${selectId}-helper`} className="mt-1 text-xs text-[#627386]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
});

Select.displayName = 'Select';
export default Select;
