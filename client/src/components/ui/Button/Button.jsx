import React, { forwardRef } from 'react';

/**
 * Premium Educational Button Component
 * Supports variants: primary (navy), secondary (surface outline), outline (primary outline),
 * ghost (transparent), destructive (crimson), link (underlined), subtle (soft navy tint).
 * Sizes: xs, sm, md, lg.
 */
export const Button = forwardRef(({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  loading = false,
  leftIcon: LeftIcon,
  rightIcon: RightIcon,
  fullWidth = false,
  className = '',
  onClick,
  ...props
}, ref) => {
  const baseClasses = 'inline-flex items-center justify-center font-medium rounded-md transition-all duration-150 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed';

  const variants = {
    primary: 'bg-[#183B56] hover:bg-[#102A43] text-white shadow-sm focus-visible:ring-[#183B56]',
    secondary: 'bg-white hover:bg-[#F0F3F6] text-[#172B3A] border border-[#E1E7EC] hover:border-[#CBD5E1] shadow-xs focus-visible:ring-[#183B56]',
    outline: 'border border-[#183B56] text-[#183B56] hover:bg-[#EEF5FA] focus-visible:ring-[#183B56]',
    ghost: 'bg-transparent hover:bg-[#F0F3F6] text-[#172B3A] hover:text-[#102A43] focus-visible:ring-[#183B56]',
    destructive: 'bg-[#C84C4C] hover:bg-[#8E2828] text-white shadow-sm focus-visible:ring-[#C84C4C]',
    danger: 'bg-[#C84C4C] hover:bg-[#8E2828] text-white shadow-sm focus-visible:ring-[#C84C4C]',
    success: 'bg-[#21865B] hover:bg-[#125638] text-white shadow-sm focus-visible:ring-[#21865B]',
    subtle: 'bg-[#EEF5FA] hover:bg-[#DCEAF3] text-[#183B56] focus-visible:ring-[#183B56]',
    link: 'bg-transparent text-[#183B56] hover:underline p-0 h-auto font-medium focus-visible:ring-0',
  };

  const sizes = {
    xs: 'px-2.5 py-1 text-xs gap-1.5 h-7',
    sm: 'px-3 py-1.5 text-xs gap-1.5 h-8',
    md: 'px-4 py-2 text-sm gap-2 h-10',
    lg: 'px-5 py-2.5 text-base gap-2.5 h-12',
  };

  const widthClass = fullWidth ? 'w-full' : '';

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`${baseClasses} ${variants[variant] || variants.primary} ${variant !== 'link' ? sizes[size] || sizes.md : ''} ${widthClass} ${className}`}
      {...props}
    >
      {loading ? (
        <svg
          className="animate-spin h-4 w-4 text-current flex-shrink-0"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      ) : LeftIcon ? (
        <LeftIcon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
      ) : null}

      {children && <span className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap">{children}</span>}

      {!loading && RightIcon && (
        <RightIcon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
      )}
    </button>
  );
});

Button.displayName = 'Button';
export default Button;
