import React, { useState } from 'react';

/**
 * Educational Profile Avatar Component with Fallback Initials & Status Indicator
 */
export const Avatar = ({
  src,
  alt = 'Avatar',
  name = '',
  size = 'md',
  status, // 'online' | 'offline' | 'busy' | 'away'
  className = '',
  ...props
}) => {
  const [imageError, setImageError] = useState(false);

  const sizes = {
    xs: 'w-6 h-6 text-2xs',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12 text-base',
    xl: 'w-16 h-16 text-lg',
  };

  const statusSizes = {
    xs: 'w-1.5 h-1.5',
    sm: 'w-2 h-2',
    md: 'w-2.5 h-2.5',
    lg: 'w-3 h-3',
    xl: 'w-3.5 h-3.5',
  };

  const statusColors = {
    online: 'bg-[#21865B]',
    offline: 'bg-[#8898AA]',
    busy: 'bg-[#C84C4C]',
    away: 'bg-[#C58A28]',
  };

  // Generate 2-letter initials
  const initials = name
    ? name
        .split(' ')
        .map((n) => n[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'U';

  return (
    <div className={`relative inline-flex flex-shrink-0 ${className}`} {...props}>
      <div
        className={`
          ${sizes[size] || sizes.md}
          rounded-full flex items-center justify-center font-semibold overflow-hidden
          bg-[#DCEAF3] text-[#183B56] border border-[#E1E7EC] select-none
        `}
      >
        {src && !imageError ? (
          <img
            src={src}
            alt={alt}
            onError={() => setImageError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>

      {status && statusColors[status] && (
        <span
          className={`
            absolute bottom-0 right-0 rounded-full ring-2 ring-white
            ${statusSizes[size] || statusSizes.md}
            ${statusColors[status]}
          `}
          aria-hidden="true"
        />
      )}
    </div>
  );
};

export default Avatar;
