import React, { useState } from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';
import { IconButton } from '../Button/IconButton';

/**
 * Institutional Alert Message Component
 */
export const Alert = ({
  children,
  variant = 'info', // 'info' | 'success' | 'warning' | 'danger'
  title,
  icon: CustomIcon,
  closable = false,
  onClose,
  className = '',
  ...props
}) => {
  const [closed, setClosed] = useState(false);

  if (closed) return null;

  const defaultIcons = {
    info: Info,
    success: CheckCircle2,
    warning: AlertTriangle,
    danger: AlertCircle,
  };

  const IconComponent = CustomIcon || defaultIcons[variant] || Info;

  const variants = {
    info: 'bg-[#EDF5FB] border-[#A8CEEA] text-[#1C4E72]',
    success: 'bg-[#E8F5EE] border-[#A3D8BE] text-[#125638]',
    warning: 'bg-[#FEF7EA] border-[#F7D493] text-[#82570D]',
    danger: 'bg-[#FDF1F1] border-[#F4AEAE] text-[#8E2828]',
  };

  const iconColors = {
    info: 'text-[#3277A8]',
    success: 'text-[#21865B]',
    warning: 'text-[#C58A28]',
    danger: 'text-[#C84C4C]',
  };

  const handleClose = () => {
    setClosed(true);
    onClose?.();
  };

  return (
    <div
      role="alert"
      className={`
        flex items-start gap-3 p-4 rounded-lg border text-sm leading-relaxed
        ${variants[variant] || variants.info}
        ${className}
      `}
      {...props}
    >
      <IconComponent className={`w-5 h-5 flex-shrink-0 mt-0.5 ${iconColors[variant] || iconColors.info}`} aria-hidden="true" />
      <div className="flex-1">
        {title && <h5 className="font-semibold text-sm mb-0.5">{title}</h5>}
        <div>{children}</div>
      </div>
      {closable && (
        <IconButton
          icon={X}
          size="xs"
          variant="ghost"
          ariaLabel="Dismiss alert"
          onClick={handleClose}
          className="text-current opacity-70 hover:opacity-100 -mr-1 -mt-1"
        />
      )}
    </div>
  );
};

export default Alert;
