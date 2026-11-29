import React from 'react';

/**
 * Premium Educational Card Component
 */
export const Card = ({
  children,
  variant = 'standard',
  padding = 'md',
  className = '',
  onClick,
  ...props
}) => {
  const baseClasses = 'bg-white rounded-lg transition-all duration-200 overflow-hidden';

  const variants = {
    standard: 'border border-[#E1E7EC] shadow-xs',
    elevated: 'border border-[#E1E7EC] shadow-md',
    outlined: 'border border-[#CBD5E1] shadow-none',
    interactive: 'border border-[#E1E7EC] shadow-xs hover:border-[#183B56] hover:shadow-md cursor-pointer active:scale-[0.995]',
    info: 'bg-[#EDF5FB] border border-[#A8CEEA] shadow-xs',
    muted: 'bg-[#F0F3F6] border border-[#E1E7EC] shadow-none',
  };

  const paddings = {
    none: '',
    sm: 'p-3',
    md: 'p-5',
    lg: 'p-7',
  };

  return (
    <div
      className={`${baseClasses} ${variants[variant] || variants.standard} ${paddings[padding] || paddings.md} ${className}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader = ({ children, className = '', ...props }) => (
  <div className={`flex items-start justify-between pb-3 border-b border-[#EEF2F6] ${className}`} {...props}>
    {children}
  </div>
);

export const CardTitle = ({ children, as: Tag = 'h3', className = '', ...props }) => (
  <Tag className={`text-base font-semibold text-[#172B3A] tracking-tight ${className}`} {...props}>
    {children}
  </Tag>
);

export const CardDescription = ({ children, className = '', ...props }) => (
  <p className={`text-xs text-[#627386] mt-0.5 ${className}`} {...props}>
    {children}
  </p>
);

export const CardContent = ({ children, className = '', ...props }) => (
  <div className={`pt-3 ${className}`} {...props}>
    {children}
  </div>
);

export const CardFooter = ({ children, className = '', ...props }) => (
  <div className={`mt-4 pt-3 border-t border-[#EEF2F6] flex items-center justify-between ${className}`} {...props}>
    {children}
  </div>
);

export default Card;
