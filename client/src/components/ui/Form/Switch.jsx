import React, { forwardRef } from 'react';

/**
 * Accessible Toggle Switch Component
 */
export const Switch = forwardRef(({
  id,
  name,
  label,
  description,
  checked,
  defaultChecked,
  disabled = false,
  className = '',
  onChange,
  ...props
}, ref) => {
  const switchId = id || name || `switch-${Math.random().toString(36).substring(2, 9)}`;

  return (
    <div className={`flex items-start justify-between text-left ${className}`}>
      {(label || description) && (
        <div className="mr-3 text-sm">
          {label && (
            <label
              htmlFor={switchId}
              className={`font-medium select-none cursor-pointer ${
                disabled ? 'text-[#8898AA] cursor-not-allowed' : 'text-[#172B3A]'
              }`}
            >
              {label}
            </label>
          )}
          {description && (
            <p className="text-xs text-[#627386] mt-0.5">{description}</p>
          )}
        </div>
      )}

      <div className="relative inline-flex items-center">
        <input
          ref={ref}
          id={switchId}
          name={name}
          type="checkbox"
          role="switch"
          aria-checked={checked}
          checked={checked}
          defaultChecked={defaultChecked}
          disabled={disabled}
          onChange={onChange}
          className="sr-only peer"
          {...props}
        />
        <div className="w-11 h-6 bg-[#E1E7EC] peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#183B56] peer-focus:ring-offset-2 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-[#CBD5E1] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#183B56] peer-disabled:opacity-50 cursor-pointer peer-disabled:cursor-not-allowed"></div>
      </div>
    </div>
  );
});

Switch.displayName = 'Switch';
export default Switch;
