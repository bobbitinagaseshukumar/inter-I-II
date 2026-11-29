import React from 'react';

/**
 * Institutional Divider with optional textual label
 */
export const Divider = ({
  orientation = 'horizontal',
  label,
  className = '',
  ...props
}) => {
  if (orientation === 'vertical') {
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        className={`inline-block self-stretch w-[1px] bg-[#E1E7EC] min-h-[1.5rem] mx-2 ${className}`}
        {...props}
      />
    );
  }

  if (label) {
    return (
      <div role="separator" className={`relative flex items-center my-4 ${className}`} {...props}>
        <div className="flex-grow border-t border-[#E1E7EC]" />
        <span className="flex-shrink mx-3 text-2xs font-semibold uppercase tracking-wider text-[#8898AA]">
          {label}
        </span>
        <div className="flex-grow border-t border-[#E1E7EC]" />
      </div>
    );
  }

  return (
    <hr
      role="separator"
      className={`border-0 border-t border-[#E1E7EC] my-4 w-full ${className}`}
      {...props}
    />
  );
};

export default Divider;
