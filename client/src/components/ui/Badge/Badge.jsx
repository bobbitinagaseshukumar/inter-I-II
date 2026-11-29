import React from 'react';

/**
 * Institutional Badge & Status Indicator
 */
export const Badge = ({
  children,
  variant = 'neutral',
  size = 'md',
  dot = false,
  icon: Icon,
  className = '',
  ...props
}) => {
  const baseClasses = 'inline-flex items-center font-medium rounded-full select-none';

  const variants = {
    primary: 'bg-[#EEF5FA] text-[#183B56] border border-[#DCEAF3]',
    accent: 'bg-[#FDF6E2] text-[#9E7B32] border border-[#F5E3AD]',
    success: 'bg-[#E8F5EE] text-[#125638] border border-[#A3D8BE]',
    warning: 'bg-[#FEF7EA] text-[#82570D] border border-[#F7D493]',
    danger: 'bg-[#FDF1F1] text-[#8E2828] border border-[#F4AEAE]',
    info: 'bg-[#EDF5FB] text-[#1C4E72] border border-[#A8CEEA]',
    neutral: 'bg-[#F0F3F6] text-[#172B3A] border border-[#E1E7EC]',
    outline: 'bg-transparent text-[#627386] border border-[#CBD5E1]',
  };

  const dotColors = {
    primary: 'bg-[#183B56]',
    accent: 'bg-[#C49A45]',
    success: 'bg-[#21865B]',
    warning: 'bg-[#C58A28]',
    danger: 'bg-[#C84C4C]',
    info: 'bg-[#3277A8]',
    neutral: 'bg-[#627386]',
    outline: 'bg-[#627386]',
  };

  const sizes = {
    sm: 'px-2 py-0.5 text-2xs gap-1',
    md: 'px-2.5 py-1 text-xs gap-1.5',
    lg: 'px-3 py-1.5 text-sm gap-2',
  };

  return (
    <span
      className={`${baseClasses} ${variants[variant] || variants.neutral} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {dot ? (
        <span
          className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${dotColors[variant] || dotColors.neutral}`}
          aria-hidden="true"
        />
      ) : null}
      {Icon ? <Icon className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" /> : null}
      <span>{children}</span>
    </span>
  );
};

export default Badge;
