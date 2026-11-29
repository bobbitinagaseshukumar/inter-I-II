import React from 'react';

/**
 * Institutional Skeleton Placeholder with accessible pulse animation
 */
export const Skeleton = ({
  variant = 'text', // 'text' | 'circle' | 'rect'
  width,
  height,
  className = '',
  ...props
}) => {
  const variants = {
    text: 'h-4 w-full rounded',
    circle: 'rounded-full flex-shrink-0',
    rect: 'rounded-md w-full',
  };

  const style = {
    width: width || (variant === 'circle' ? height : undefined),
    height: height || undefined,
  };

  return (
    <div
      aria-hidden="true"
      style={style}
      className={`bg-[#E1E7EC] animate-pulse ${variants[variant] || variants.text} ${className}`}
      {...props}
    />
  );
};

export default Skeleton;
