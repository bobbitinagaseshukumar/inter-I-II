import React from 'react';
import { Badge } from './Badge';

/**
 * Institutional Centralized Status Badge System
 * Maps 16 domain states to appropriate semantic color tokens & labels.
 */
export const StatusBadge = ({
  status = 'pending',
  label: customLabel,
  size = 'md',
  dot = true,
  className = '',
}) => {
  const normalized = String(status).toLowerCase().trim().replace(/\s+/g, '_');

  const statusConfig = {
    // 1. Success States
    active: { variant: 'success', label: 'Active' },
    approved: { variant: 'success', label: 'Approved' },
    completed: { variant: 'success', label: 'Completed' },
    paid: { variant: 'success', label: 'Paid' },
    present: { variant: 'success', label: 'Present' },
    published: { variant: 'success', label: 'Published' },

    // 2. Warning / In-Progress States
    pending: { variant: 'warning', label: 'Pending Review' },
    in_progress: { variant: 'warning', label: 'In Progress' },
    late: { variant: 'warning', label: 'Late' },
    submitted: { variant: 'warning', label: 'Submitted' },

    // 3. Danger / Negative States
    inactive: { variant: 'neutral', label: 'Inactive' },
    rejected: { variant: 'danger', label: 'Rejected' },
    unpaid: { variant: 'danger', label: 'Unpaid' },
    overdue: { variant: 'danger', label: 'Overdue' },
    absent: { variant: 'danger', label: 'Absent' },

    // 4. Draft / Informational States
    draft: { variant: 'neutral', label: 'Draft' },
  };

  const config = statusConfig[normalized] || {
    variant: 'neutral',
    label: normalized.charAt(0).toUpperCase() + normalized.slice(1).replace('_', ' '),
  };

  return (
    <Badge
      variant={config.variant}
      size={size}
      dot={dot}
      className={className}
    >
      {customLabel || config.label}
    </Badge>
  );
};

export default StatusBadge;
