import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { IconButton } from '../Button/IconButton';

/**
 * Accessible Modal Dialog Component
 */
export const Modal = ({
  isOpen = false,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  closeOnBackdrop = true,
  closeOnEscape = true,
  className = '',
}) => {
  const modalRef = useRef(null);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen || !closeOnEscape) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeOnEscape, onClose]);

  // Lock body scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
    full: 'max-w-[95vw] h-[90vh]',
  };

  return (
    <div
      className="fixed inset-0 z-[1400] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? 'modal-title' : undefined}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#102A43]/60 backdrop-blur-xs transition-opacity duration-200"
        onClick={closeOnBackdrop ? onClose : undefined}
        aria-hidden="true"
      />

      {/* Modal Surface */}
      <div
        ref={modalRef}
        className={`
          relative w-full bg-white rounded-xl shadow-xl border border-[#E1E7EC]
          flex flex-col max-h-[90vh] overflow-hidden z-10
          transition-all transform duration-200
          ${sizes[size] || sizes.md}
          ${className}
        `}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EEF2F6]">
          <div>
            {title && (
              <h3 id="modal-title" className="text-base font-semibold text-[#172B3A]">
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
              ariaLabel="Close modal"
              onClick={onClose}
            />
          )}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto text-[#172B3A] text-sm">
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

export default Modal;
