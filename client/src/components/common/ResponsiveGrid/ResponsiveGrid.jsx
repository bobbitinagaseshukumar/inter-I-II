import React from 'react';

/**
 * Adaptive Responsive Grid layout
 */
export const ResponsiveGrid = ({
  children,
  cols = 3, // 1 | 2 | 3 | 4
  gap = 'md', // 'sm' | 'md' | 'lg'
  className = '',
  ...props
}) => {
  const columnClasses = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 md:grid-cols-2',
    3: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
  };

  const gapClasses = {
    sm: 'gap-3 sm:gap-4',
    md: 'gap-4 sm:gap-6',
    lg: 'gap-6 sm:gap-8',
  };

  return (
    <div
      className={`grid ${columnClasses[cols] || columnClasses[3]} ${gapClasses[gap] || gapClasses.md} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export default ResponsiveGrid;
