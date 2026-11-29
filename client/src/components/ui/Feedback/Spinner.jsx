import React from 'react';

/**
 * Institutional Loading Spinner
 */
export const Spinner = ({
  size = 'md',
  color = 'primary', // 'primary' | 'white' | 'neutral' | 'accent'
  className = '',
  ariaLabel = 'Loading',
}) => {
  const sizes = {
    xs: 'w-3.5 h-3.5 border-2',
    sm: 'w-4 h-4 border-2',
    md: 'w-6 h-6 border-2',
    lg: 'w-8 h-8 border-3',
    xl: 'w-12 h-12 border-4',
  };

  const colors = {
    primary: 'border-[#183B56]/20 border-t-[#183B56]',
    white: 'border-white/20 border-t-white',
    neutral: 'border-[#627386]/20 border-t-[#627386]',
    accent: 'border-[#C49A45]/20 border-t-[#C49A45]',
  };

  return (
    <div
      role="status"
      aria-label={ariaLabel}
      className={`inline-block animate-spin rounded-full ${sizes[size] || sizes.md} ${colors[color] || colors.primary} ${className}`}
    >
      <span className="sr-only">{ariaLabel}</span>
    </div>
  );
};

export default Spinner;
