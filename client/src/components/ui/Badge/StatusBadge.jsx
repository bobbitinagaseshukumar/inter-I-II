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
    verified: { variant: 'success', label: 'Verified' },
    present: { variant: 'success', label: 'Present' },
    published: { variant: 'success', label: 'Published' },
    resolved: { variant: 'success', label: 'Resolved' },
    enrolled: { variant: 'success', label: 'Enrolled' },
    pass: { variant: 'success', label: 'Pass' },

    // 2. Warning / In-Progress States
    pending: { variant: 'warning', label: 'Pending Review' },
    pending_verification: { variant: 'warning', label: 'Pending Verification' },
    in_progress: { variant: 'warning', label: 'In Progress' },
    partial: { variant: 'warning', label: 'Partial' },
    late: { variant: 'warning', label: 'Late' },
    leave: { variant: 'warning', label: 'On Leave' },
    submitted: { variant: 'warning', label: 'Submitted' },
    waitlisted: { variant: 'warning', label: 'Waitlisted' },
    open: { variant: 'warning', label: 'Open' },

    // 3. Danger / Negative States
    inactive: { variant: 'neutral', label: 'Inactive' },
    rejected: { variant: 'danger', label: 'Rejected' },
    unpaid: { variant: 'danger', label: 'Unpaid' },
    overdue: { variant: 'danger', label: 'Overdue' },
    absent: { variant: 'danger', label: 'Absent' },
    failed: { variant: 'danger', label: 'Failed' },

    // 4. Info / Active Portal States
    upcoming: { variant: 'info', label: 'Upcoming' },
    on_duty: { variant: 'info', label: 'Official Duty' },

    // 5. Draft / Informational States
    draft: { variant: 'neutral', label: 'Draft' },
    closed: { variant: 'neutral', label: 'Closed' },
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
