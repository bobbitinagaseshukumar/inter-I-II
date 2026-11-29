import React, { useState, useRef, useEffect } from 'react';

/**
 * Accessible Dropdown Menu Component
 */
export const Dropdown = ({
  trigger,
  children,
  align = 'right', // 'right' | 'left'
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const alignments = {
    right: 'right-0',
    left: 'left-0',
  };

  return (
    <div ref={dropdownRef} className={`relative inline-block text-left ${className}`}>
      <div onClick={() => setIsOpen((prev) => !prev)}>
        {trigger}
      </div>

      {isOpen && (
        <div
          role="menu"
          className={`
            absolute z-[1000] mt-1.5 w-56 rounded-lg bg-white p-1.5
            shadow-lg border border-[#E1E7EC] animate-in fade-in zoom-in-95 duration-100
            ${alignments[align] || alignments.right}
          `}
        >
          {typeof children === 'function' ? children({ close: () => setIsOpen(false) }) : children}
        </div>
      )}
    </div>
  );
};

export const DropdownItem = ({
  children,
  icon: Icon,
  onClick,
  disabled = false,
  destructive = false,
  className = '',
}) => {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={`
        w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-md text-left transition-colors
        ${disabled ? 'opacity-50 cursor-not-allowed text-[#8898AA]' : ''}
        ${destructive
          ? 'text-[#C84C4C] hover:bg-[#FDF1F1]'
          : 'text-[#172B3A] hover:bg-[#F0F3F6]'
        }
        ${className}
      `}
    >
      {Icon && <Icon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />}
      <span className="flex-1">{children}</span>
    </button>
  );
};

export const DropdownDivider = () => (
  <div className="my-1 border-t border-[#EEF2F6]" role="separator" />
);

export default Dropdown;
