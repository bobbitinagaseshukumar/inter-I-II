import React from 'react';
import { AlertTriangle, Info, CheckCircle2 } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from '../Button/Button';

/**
 * Standard Institutional Confirmation Dialog
 */
export const ConfirmDialog = ({
  isOpen = false,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  type = 'warning', // 'warning' | 'danger' | 'info' | 'success'
  loading = false,
}) => {
  const icons = {
    warning: <AlertTriangle className="w-6 h-6 text-[#C58A28]" />,
    danger: <AlertTriangle className="w-6 h-6 text-[#C84C4C]" />,
    info: <Info className="w-6 h-6 text-[#3277A8]" />,
    success: <CheckCircle2 className="w-6 h-6 text-[#21865B]" />,
  };

  const confirmVariants = {
    warning: 'primary',
    danger: 'destructive',
    info: 'primary',
    success: 'primary',
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={loading}>
            {cancelText}
          </Button>
          <Button
            variant={confirmVariants[type] || 'primary'}
            size="sm"
            onClick={onConfirm}
            loading={loading}
          >
            {confirmText}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-4">
        <div className="flex-shrink-0 p-2 rounded-full bg-[#F0F3F6]">
          {icons[type] || icons.warning}
        </div>
        <div>
          <h4 className="text-sm font-semibold text-[#172B3A]">{title}</h4>
          <p className="mt-1 text-xs text-[#627386] leading-relaxed">{message}</p>
        </div>
      </div>
    </Modal>
  );
};

export default ConfirmDialog;
