import React, { forwardRef } from 'react';

/**
 * Compact Icon Button for toolbars, actions, and table rows
 */
export const IconButton = forwardRef(({
  icon: Icon,
  variant = 'ghost',
  size = 'md',
  type = 'button',
  disabled = false,
  loading = false,
  ariaLabel,
  className = '',
  onClick,
  ...props
}, ref) => {
  const baseClasses = 'inline-flex items-center justify-center rounded-md transition-all duration-150 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none';

  const variants = {
    primary: 'bg-[#183B56] hover:bg-[#102A43] text-white shadow-xs focus-visible:ring-[#183B56]',
    secondary: 'bg-white hover:bg-[#F0F3F6] text-[#172B3A] border border-[#E1E7EC] hover:border-[#CBD5E1] shadow-xs focus-visible:ring-[#183B56]',
    outline: 'border border-[#183B56] text-[#183B56] hover:bg-[#EEF5FA] focus-visible:ring-[#183B56]',
    ghost: 'bg-transparent hover:bg-[#F0F3F6] text-[#627386] hover:text-[#172B3A] focus-visible:ring-[#183B56]',
    destructive: 'bg-transparent hover:bg-[#FDF1F1] text-[#C84C4C] hover:text-[#8E2828] focus-visible:ring-[#C84C4C]',
  };

  const sizes = {
    xs: 'w-7 h-7 text-xs',
    sm: 'w-8 h-8 text-sm',
    md: 'w-10 h-10 text-base',
    lg: 'w-12 h-12 text-lg',
  };

  return (
    <button
      ref={ref}
      type={type}
      aria-label={ariaLabel}
      disabled={disabled || loading}
      onClick={onClick}
      className={`${baseClasses} ${variants[variant] || variants.ghost} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading ? (
        <svg className="animate-spin h-4 w-4 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      ) : Icon ? (
        <Icon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
      ) : null}
    </button>
  );
});

IconButton.displayName = 'IconButton';
export default IconButton;
