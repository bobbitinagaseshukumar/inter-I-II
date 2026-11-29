import React from 'react';

/**
 * Standard Responsive Page Container
 */
export const PageContainer = ({
  children,
  maxWidth = '7xl', // '5xl' | '6xl' | '7xl' | 'full'
  className = '',
  ...props
}) => {
  const maxWidths = {
    '5xl': 'max-w-5xl',
    '6xl': 'max-w-6xl',
    '7xl': 'max-w-7xl',
    full: 'max-w-full',
  };

  return (
    <div
      className={`w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 ${maxWidths[maxWidth] || maxWidths['7xl']} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export default PageContainer;
