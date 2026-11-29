import React from 'react';

/**
 * Institutional Linear Progress Bar
 */
export const ProgressBar = ({
  value = 0,
  max = 100,
  label,
  showPercentage = true,
  variant = 'primary', // 'primary' | 'success' | 'warning' | 'danger' | 'accent'
  size = 'md', // 'sm' | 'md' | 'lg'
  className = '',
}) => {
  const percentage = Math.min(Math.max(Math.round((value / max) * 100), 0), 100);

  const variants = {
    primary: 'bg-[#183B56]',
    success: 'bg-[#21865B]',
    warning: 'bg-[#C58A28]',
    danger: 'bg-[#C84C4C]',
    accent: 'bg-[#C49A45]',
  };

  const sizes = {
    sm: 'h-1.5',
    md: 'h-2.5',
    lg: 'h-4',
  };

  return (
    <div className={`w-full ${className}`}>
      {(label || showPercentage) && (
        <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
          {label && <span className="text-[#172B3A]">{label}</span>}
          {showPercentage && <span className="text-[#627386] font-mono">{percentage}%</span>}
        </div>
      )}

      <div className={`w-full bg-[#E1E7EC] rounded-full overflow-hidden ${sizes[size] || sizes.md}`}>
        <div
          role="progressbar"
          aria-valuenow={value}
          aria-valuemin={0}
          aria-valuemax={max}
          style={{ width: `${percentage}%` }}
          className={`h-full rounded-full transition-all duration-300 ${variants[variant] || variants.primary}`}
        />
      </div>
    </div>
  );
};

/**
 * Institutional Circular Progress Indicator
 */
export const CircularProgress = ({
  value = 0,
  max = 100,
  size = 48,
  strokeWidth = 4,
  variant = 'primary',
  showLabel = true,
  className = '',
}) => {
  const percentage = Math.min(Math.max(Math.round((value / max) * 100), 0), 100);
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  const strokeColors = {
    primary: '#183B56',
    success: '#21865B',
    warning: '#C58A28',
    danger: '#C84C4C',
    accent: '#C49A45',
  };

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      <svg width={size} height={size} className="transform -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#E1E7EC"
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={strokeColors[variant] || strokeColors.primary}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="transparent"
          className="transition-all duration-300"
        />
      </svg>
      {showLabel && (
        <span className="absolute text-xs font-bold font-mono text-[#172B3A]">
          {percentage}%
        </span>
      )}
    </div>
  );
};

export default ProgressBar;
