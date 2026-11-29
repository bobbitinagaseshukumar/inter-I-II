import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { IconButton } from '../Button/IconButton';

/**
 * Accessible Slide-out Drawer Panel
 */
export const Drawer = ({
  isOpen = false,
  onClose,
  title,
  description,
  children,
  footer,
  position = 'right', // 'right' | 'left' | 'bottom'
  size = 'md', // 'sm' | 'md' | 'lg'
  closeOnBackdrop = true,
  className = '',
}) => {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e) => {
        if (e.key === 'Escape') onClose?.();
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = '';
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const widthSizes = {
    sm: 'max-w-xs',
    md: 'max-w-md',
    lg: 'max-w-lg',
  };

  const positions = {
    right: 'inset-y-0 right-0 w-full animate-in slide-in-from-right duration-200',
    left: 'inset-y-0 left-0 w-full animate-in slide-in-from-left duration-200',
    bottom: 'inset-x-0 bottom-0 h-auto max-h-[85vh] animate-in slide-in-from-bottom duration-200',
  };

  return (
    <div
      className="fixed inset-0 z-[1400] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? 'drawer-title' : undefined}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#102A43]/50 backdrop-blur-xs transition-opacity"
        onClick={closeOnBackdrop ? onClose : undefined}
        aria-hidden="true"
      />

      {/* Drawer Surface */}
      <div
        className={`
          fixed bg-white shadow-2xl flex flex-col z-10 border-[#E1E7EC]
          ${positions[position] || positions.right}
          ${position !== 'bottom' ? widthSizes[size] || widthSizes.md : ''}
          ${position === 'right' ? 'border-l' : position === 'left' ? 'border-r' : 'border-t rounded-t-xl'}
          ${className}
        `}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EEF2F6]">
          <div>
            {title && (
              <h3 id="drawer-title" className="text-base font-semibold text-[#172B3A]">
                {title}
              </h3>
            )}
            {description && (
              <p className="text-xs text-[#627386] mt-0.5">{description}</p>
            )}
          </div>
          {onClose && (
            <IconButton
              icon={X}
              size="sm"
              variant="ghost"
              ariaLabel="Close drawer"
              onClick={onClose}
            />
          )}
        </div>

        {/* Content */}
        <div className="flex-1 p-6 overflow-y-auto text-sm text-[#172B3A]">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="flex items-center justify-end gap-3 px-6 py-4 bg-[#F7F8FA] border-t border-[#EEF2F6]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default Drawer;
