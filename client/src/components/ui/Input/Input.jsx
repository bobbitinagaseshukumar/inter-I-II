import React, { forwardRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/**
 * Premium Educational Form Input Component
 */
export const Input = forwardRef(({
  id,
  name,
  type = 'text',
  label,
  value,
  defaultValue,
  placeholder,
  disabled = false,
  readOnly = false,
  required = false,
  error,
  helperText,
  leftIcon: LeftIcon,
  rightIcon: RightIcon,
  size = 'md',
  className = '',
  onChange,
  onBlur,
  onFocus,
  ...props
}, ref) => {
  const [showPassword, setShowPassword] = useState(false);
  const inputId = id || name || `input-${Math.random().toString(36).substring(2, 9)}`;

  const isPassword = type === 'password';
  const effectiveType = isPassword ? (showPassword ? 'text' : 'password') : type;

  const sizes = {
    sm: 'px-3 py-1.5 text-xs h-8',
    md: 'px-3.5 py-2 text-sm h-10',
    lg: 'px-4 py-2.5 text-base h-12',
  };

  const hasLeftIcon = Boolean(LeftIcon);
  const hasRightIcon = Boolean(RightIcon) || isPassword;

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
        {hasLeftIcon && (
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#627386]">
            <LeftIcon className="h-4 w-4" aria-hidden="true" />
          </div>
        )}

        <input
          ref={ref}
          id={inputId}
          name={name}
          type={effectiveType}
          value={value}
          defaultValue={defaultValue}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined}
          onChange={onChange}
          onBlur={onBlur}
          onFocus={onFocus}
          className={`
            w-full rounded-md border font-sans transition-all duration-150
            bg-white text-[#172B3A] placeholder-[#8898AA]
            focus:outline-none focus:ring-2 focus:ring-offset-0
            disabled:bg-[#F0F3F6] disabled:text-[#8898AA] disabled:cursor-not-allowed
            ${hasLeftIcon ? 'pl-9' : ''}
            ${hasRightIcon ? 'pr-9' : ''}
            ${error
              ? 'border-[#C84C4C] focus:border-[#C84C4C] focus:ring-[#FDF1F1]'
              : 'border-[#E1E7EC] hover:border-[#CBD5E1] focus:border-[#183B56] focus:ring-[#EEF5FA]'
            }
            ${sizes[size] || sizes.md}
            ${className}
          `}
          {...props}
        />

        {isPassword ? (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#627386] hover:text-[#172B3A] focus:outline-none"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        ) : RightIcon ? (
          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-[#627386]">
            <RightIcon className="h-4 w-4" aria-hidden="true" />
          </div>
        ) : null}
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

Input.displayName = 'Input';
export default Input;
