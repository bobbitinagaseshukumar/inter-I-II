/**
 * Shared Fintech Fee Formatting & Status Utilities
 */

export const formatINR = (amount) => {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
};

export const formatDate = (dateVal) => {
  if (!dateVal) return '—';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const formatDateTime = (dateVal) => {
  if (!dateVal) return '—';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/**
 * Determine clean status badge props for a fee charge or account
 * Paid -> emerald, Partial -> blue, Overdue -> red, Pending -> amber
 */
export const resolveFeeChargeStatus = (charge) => {
  const net = Number(charge.net_amount ?? charge.charge_amount ?? 0);
  const paid = Number(charge.paid_amount ?? 0);
  const balance = Number(charge.balance_amount ?? Math.max(0, net - paid));
  const dueDate = charge.effective_due_date || charge.due_date || charge.section_due_date;

  if (balance <= 0 && net > 0) {
    return {
      key: 'paid',
      label: 'Paid',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }

  if (dueDate) {
    const due = new Date(dueDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (!isNaN(due.getTime()) && due < today && balance > 0) {
      return {
        key: 'overdue',
        label: 'Overdue',
        badgeClass: 'bg-red-50 text-red-700 border-red-200',
      };
    }
  }

  if (paid > 0 && balance > 0) {
    return {
      key: 'partial',
      label: 'Partially Paid',
      badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    };
  }

  return {
    key: 'pending',
    label: 'Pending',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  };
};

/**
 * Lifecycle status mapping for transactions
 */
export const resolveTransactionStatus = (tx) => {
  const rawStatus = (tx.verification_status || tx.status || 'pending').toLowerCase();

  switch (rawStatus) {
    case 'verified':
    case 'success':
    case 'successful':
      return {
        key: 'verified',
        label: rawStatus === 'verified' ? 'Verified' : 'Successful',
        isConfirmed: true,
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'pending_verification':
    case 'submitted':
      return {
        key: 'pending_verification',
        label: 'Submitted for verification',
        isConfirmed: false,
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
      };
    case 'initiated':
      return {
        key: 'initiated',
        label: 'Initiated',
        isConfirmed: false,
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
      };
    case 'rejected':
      return {
        key: 'rejected',
        label: 'Rejected',
        isConfirmed: false,
        badgeClass: 'bg-red-50 text-red-700 border-red-200',
      };
    case 'failed':
      return {
        key: 'failed',
        label: 'Failed',
        isConfirmed: false,
        badgeClass: 'bg-red-50 text-red-700 border-red-200',
      };
    case 'refunded':
    case 'reversed':
      return {
        key: 'refunded',
        label: 'Refunded',
        isConfirmed: false,
        badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
      };
    default:
      return {
        key: 'pending',
        label: 'Pending',
        isConfirmed: false,
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
      };
  }
};

/**
 * Export table rows cleanly as CSV
 */
export const exportRowsToCSV = (filename, headers, rows) => {
  const escape = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escape).join(','),
    ...rows.map((r) => r.map(escape).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
