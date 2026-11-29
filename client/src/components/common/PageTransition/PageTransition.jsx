import React from 'react';

/**
 * Lightweight Page Transition Wrapper
 * Applies subtle GPU-accelerated entrance animation (fade-in & slight Y-translate)
 * without extra heavyweight animation dependencies or route rendering delays.
 */
export const PageTransition = ({ children, className = '' }) => {
  return (
    <div className={`motion-page-enter w-full ${className}`}>
      {children}
    </div>
  );
};
