import React, { forwardRef } from 'react';
import { Check } from 'lucide-react';

/**
 * Accessible Institutional Checkbox
 */
export const Checkbox = forwardRef(({
  id,
  name,
  label,
  description,
  checked,
  defaultChecked,
  disabled = false,
  required = false,
  error,
  className = '',
  onChange,
  ...props
}, ref) => {
  const checkboxId = id || name || `checkbox-${Math.random().toString(36).substring(2, 9)}`;

  return (
    <div className={`flex items-start text-left ${className}`}>
      <div className="flex items-center h-5">
        <input
          ref={ref}
          id={checkboxId}
          name={name}
          type="checkbox"
          checked={checked}
          defaultChecked={defaultChecked}
          disabled={disabled}
          required={required}
          onChange={onChange}
          className="w-4 h-4 rounded border-[#E1E7EC] text-[#183B56] focus:ring-[#183B56] focus:ring-offset-0 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          {...props}
        />
      </div>
      {(label || description) && (
        <div className="ml-2.5 text-sm">
          {label && (
            <label
              htmlFor={checkboxId}
              className={`font-medium select-none cursor-pointer ${
                disabled ? 'text-[#8898AA] cursor-not-allowed' : 'text-[#172B3A]'
              }`}
            >
              {label}
              {required && <span className="text-[#C84C4C] ml-1">*</span>}
            </label>
          )}
          {description && (
            <p className="text-xs text-[#627386] mt-0.5">{description}</p>
          )}
          {error && (
            <p className="text-xs text-[#C84C4C] font-medium mt-0.5">{error}</p>
          )}
        </div>
      )}
    </div>
  );
});

Checkbox.displayName = 'Checkbox';
export default Checkbox;
