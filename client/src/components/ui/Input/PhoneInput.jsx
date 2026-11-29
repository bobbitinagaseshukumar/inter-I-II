import React, { forwardRef } from 'react';
import { Phone } from 'lucide-react';

/**
 * Standard Institutional Phone Number Input
 */
export const PhoneInput = forwardRef(({
  id,
  name,
  label,
  value,
  defaultValue = '',
  countryCode = '+91',
  placeholder = '98765 43210',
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
  const inputId = id || name || `phone-${Math.random().toString(36).substr(2, 7)}`;

  const sizes = {
    sm: 'h-8 text-xs',
    md: 'h-10 text-sm',
    lg: 'h-12 text-base',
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

      <div className="relative flex rounded-md shadow-xs">
        {/* Country Code Prefix */}
        <span className="inline-flex items-center px-3 rounded-l-md border border-r-0 border-[#E1E7EC] bg-[#F0F3F6] text-[#627386] text-xs font-semibold select-none">
          <Phone className="w-3.5 h-3.5 mr-1.5 text-[#8898AA]" />
          {countryCode}
        </span>

        <input
          ref={ref}
          id={inputId}
          name={name}
          type="tel"
          value={value}
          defaultValue={defaultValue}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          aria-invalid={Boolean(error)}
          onChange={onChange}
          onBlur={onBlur}
          className={`
            flex-1 rounded-r-md border font-sans px-3 transition-colors duration-150
            bg-white text-[#172B3A] placeholder-[#8898AA]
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

PhoneInput.displayName = 'PhoneInput';
export default PhoneInput;
