import React from 'react';

/**
 * Reusable Content Section with title, action, and clean card or surface container
 */
export const ContentSection = ({
  title,
  subtitle,
  action,
  children,
  surface = 'white', // 'white' | 'muted' | 'transparent'
  padding = 'md', // 'sm' | 'md' | 'lg' | 'none'
  className = '',
  ...props
}) => {
  const surfaces = {
    white: 'bg-white border border-[#E1E7EC] rounded-xl shadow-xs',
    muted: 'bg-[#F0F3F6] border border-[#E1E7EC] rounded-xl',
    transparent: 'bg-transparent',
  };

  const paddings = {
    none: '',
    sm: 'p-3 sm:p-4',
    md: 'p-5 sm:p-6',
    lg: 'p-6 sm:p-8',
  };

  return (
    <section className={`space-y-4 ${className}`} {...props}>
      {(title || subtitle || action) && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            {title && (
              <h2 className="text-base sm:text-lg font-bold text-[#172B3A] tracking-tight">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs text-[#627386] mt-0.5">{subtitle}</p>
            )}
          </div>
          {action && <div className="flex-shrink-0">{action}</div>}
        </div>
      )}

      <div className={`${surfaces[surface] || surfaces.white} ${paddings[padding] || paddings.md}`}>
        {children}
      </div>
    </section>
  );
};

export const SectionHeader = ({
  title,
  description,
  action,
  className = '',
}) => (
  <div className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#EEF2F6] ${className}`}>
    <div>
      <h3 className="text-base font-bold text-[#172B3A] tracking-tight">{title}</h3>
      {description && <p className="text-xs text-[#627386] mt-0.5">{description}</p>}
    </div>
    {action && <div className="flex-shrink-0">{action}</div>}
  </div>
);

export default ContentSection;
