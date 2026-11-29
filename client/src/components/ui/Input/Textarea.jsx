import React, { forwardRef } from 'react';

/**
 * Reusable Form Textarea Component
 */
export const Textarea = forwardRef(({
  id,
  name,
  label,
  value,
  defaultValue,
  placeholder,
  rows = 4,
  disabled = false,
  readOnly = false,
  required = false,
  error,
  helperText,
  className = '',
  onChange,
  onBlur,
  ...props
}, ref) => {
  const inputId = id || name || `textarea-${Math.random().toString(36).substring(2, 9)}`;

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

      <textarea
        ref={ref}
        id={inputId}
        name={name}
        value={value}
        defaultValue={defaultValue}
        placeholder={placeholder}
        rows={rows}
        disabled={disabled}
        readOnly={readOnly}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined}
        onChange={onChange}
        onBlur={onBlur}
        className={`
          w-full rounded-md border font-sans text-sm p-3 transition-all duration-150
          bg-white text-[#172B3A] placeholder-[#8898AA] shadow-xs
          focus:outline-none focus:ring-2 focus:ring-offset-0
          disabled:bg-[#F0F3F6] disabled:text-[#8898AA] disabled:cursor-not-allowed
          ${error
            ? 'border-[#C84C4C] focus:border-[#C84C4C] focus:ring-[#FDF1F1]'
            : 'border-[#E1E7EC] hover:border-[#CBD5E1] focus:border-[#183B56] focus:ring-[#EEF5FA]'
          }
          ${className}
        `}
        {...props}
      />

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

Textarea.displayName = 'Textarea';
export default Textarea;
