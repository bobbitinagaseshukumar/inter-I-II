import React, { forwardRef } from 'react';
import { Calendar } from 'lucide-react';

/**
 * Institutional Date Selector Input
 */
export const DateInput = forwardRef(({
  id,
  name,
  label,
  value,
  defaultValue,
  min,
  max,
  disabled = false,
  required = false,
  error,
  helperText,
  size = 'md',
  className = '',
  onChange,
  onBlur,
  ...props
}, ref) => {
  const inputId = id || name || `date-${Math.random().toString(36).substr(2, 7)}`;

  const sizes = {
    sm: 'h-8 text-xs px-2.5',
    md: 'h-10 text-sm px-3.5',
    lg: 'h-12 text-base px-4',
  };

  return (
    <div className="w-full text-left">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold text-[#172B3A] mb-1.5 uppercase tracking-wider"
        >
          {label}
          {required && <span className="text-[#C84C4C] ml-1" aria-hidden="true">*</span>}
        </label>
      )}

      <div className="relative rounded-md shadow-xs">
        <input
          ref={ref}
          id={inputId}
          name={name}
          type="date"
          value={value}
          defaultValue={defaultValue}
          min={min}
          max={max}
          disabled={disabled}
          required={required}
          aria-invalid={Boolean(error)}
          onChange={onChange}
          onBlur={onBlur}
          className={`
            w-full rounded-md border font-sans transition-colors duration-150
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
        />
      </div>

      {error ? (
        <p id={`${inputId}-error`} className="mt-1 text-xs text-[#C84C4C] font-medium" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p id={`${inputId}-helper`} className="mt-1 text-xs text-[#627386]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
});

DateInput.displayName = 'DateInput';
export default DateInput;
