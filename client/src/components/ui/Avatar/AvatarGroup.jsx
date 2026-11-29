import React from 'react';
import { Avatar } from './Avatar';

/**
 * Institutional Avatar Group with Overlapping Avatars & Overflow Counter
 */
export const AvatarGroup = ({
  users = [],
  max = 4,
  size = 'md',
  className = '',
}) => {
  const visible = users.slice(0, max);
  const remaining = users.length - max;

  const overlapSizes = {
    xs: '-space-x-1.5',
    sm: '-space-x-2',
    md: '-space-x-2.5',
    lg: '-space-x-3',
  };

  const counterSizes = {
    xs: 'w-6 h-6 text-2xs',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-xs',
    lg: 'w-12 h-12 text-sm',
  };

  return (
    <div className={`flex items-center ${overlapSizes[size] || overlapSizes.md} ${className}`}>
      {visible.map((u, idx) => (
        <Avatar
          key={idx}
          name={u.name}
          src={u.src}
          size={size}
          className="ring-2 ring-white"
        />
      ))}

      {remaining > 0 && (
        <div
          className={`
            ${counterSizes[size] || counterSizes.md}
            rounded-full bg-[#183B56] text-white font-semibold flex items-center justify-center
            ring-2 ring-white select-none shadow-xs
          `}
          title={`${remaining} more members`}
        >
          +{remaining}
        </div>
      )}
    </div>
  );
};

export default AvatarGroup;
