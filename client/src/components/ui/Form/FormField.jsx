import React from 'react';

/**
 * Universal Form Field Wrapper
 */
export const FormField = ({
  id,
  label,
  required = false,
  error,
  helperText,
  children,
  className = '',
}) => {
  return (
    <div className={`w-full text-left ${className}`}>
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-semibold text-[#172B3A] mb-1.5 uppercase tracking-wider"
        >
          {label}
          {required && <span className="text-[#C84C4C] ml-1" aria-hidden="true">*</span>}
        </label>
      )}

      {children}

      {error ? (
        <p id={id ? `${id}-error` : undefined} className="mt-1 text-xs text-[#C84C4C] font-medium" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p id={id ? `${id}-helper` : undefined} className="mt-1 text-xs text-[#627386]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
};

export default FormField;
