import React from 'react';
import { Spinner } from '../../ui/Feedback/Spinner';

/**
 * Reusable Section Loading Placeholder
 */
export const LoadingSection = ({
  message = 'Loading data...',
  size = 'md',
  minHeight = 'min-h-[200px]',
  className = '',
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`w-full flex flex-col items-center justify-center p-8 text-[#627386] ${minHeight} ${className}`}
    >
      <Spinner size={size} color="primary" />
      {message && <p className="mt-3 text-xs font-medium text-[#627386]">{message}</p>}
    </div>
  );
};

export default LoadingSection;
