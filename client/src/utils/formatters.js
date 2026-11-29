/**
 * Analytics Data Formatting Utilities
 * Standardized across charts, KPI cards, and reports.
 * Stage 02 Part 04
 */

/**
 * Formats a number as Indian Currency (INR, ₹).
 * @param {number|string|null|undefined} value
 * @param {object} options - { compact: boolean, decimals: number }
 * @returns {string} e.g. "₹4,50,000" or "₹4.5 L" or "—"
 */
export function formatCurrency(value, options = {}) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (isNaN(num)) return '—';

  const { compact = false, decimals = 2 } = options;

  if (compact) {
    const abs = Math.abs(num);
    const sign = num < 0 ? '-' : '';
    if (abs >= 10000000) {
      return `${sign}₹${(abs / 10000000).toFixed(decimals)} Cr`;
    }
    if (abs >= 100000) {
      return `${sign}₹${(abs / 100000).toFixed(decimals)} L`;
    }
    if (abs >= 1000) {
      return `${sign}₹${(abs / 1000).toFixed(decimals)} K`;
    }
    return `${sign}₹${abs.toFixed(0)}`;
  }

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: decimals,
    minimumFractionDigits: 0,
  }).format(num);
}

/**
 * Formats a number with Indian numbering system groupings (e.g. 1,50,000).
 * @param {number|string|null|undefined} value
 * @param {object} options
 * @returns {string}
 */
export function formatNumber(value, options = {}) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (isNaN(num)) return '—';

  const { compact = false, decimals = 1 } = options;

  if (compact) {
    const abs = Math.abs(num);
    const sign = num < 0 ? '-' : '';
    if (abs >= 10000000) {
      return `${sign}${(abs / 10000000).toFixed(decimals)} Cr`;
    }
    if (abs >= 100000) {
      return `${sign}${(abs / 100000).toFixed(decimals)} L`;
    }
    if (abs >= 1000) {
      return `${sign}${(abs / 1000).toFixed(decimals)} K`;
    }
    return `${sign}${abs}`;
  }

  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: options.decimals ?? 0,
  }).format(num);
}

/**
 * Formats decimal numbers with fixed precision.
 * @param {number|string|null|undefined} value
 * @param {number} decimals
 * @returns {string}
 */
export function formatDecimal(value, decimals = 2) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (isNaN(num)) return '—';
  return num.toFixed(decimals);
}

/**
 * Formats percentage with symbol and optional sign.
 * @param {number|string|null|undefined} value
 * @param {object} options - { decimals: number, includeSign: boolean }
 * @returns {string} e.g. "87.5%" or "+12.4%"
 */
export function formatPercentage(value, options = {}) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (isNaN(num)) return '—';

  const { decimals = 1, includeSign = false } = options;
  const sign = includeSign && num > 0 ? '+' : '';
  return `${sign}${num.toFixed(decimals)}%`;
}

/**
 * Formats calendar dates consistently across the platform.
 * @param {string|Date|null|undefined} dateValue
 * @param {object} options - { format: 'short' | 'medium' | 'long' }
 * @returns {string}
 */
export function formatDate(dateValue, options = {}) {
  if (!dateValue) return '—';
  const date = new Date(dateValue);
  if (isNaN(date.getTime())) return '—';

  const { format = 'medium' } = options;

  if (format === 'short') {
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  if (format === 'long') {
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  // Default 'medium'
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats academic year labels (e.g., 2026 -> "2026 - 2027").
 * @param {number|string|null|undefined} startYear
 * @returns {string}
 */
export function formatAcademicYear(startYear) {
  if (!startYear) return '—';
  const yr = parseInt(startYear, 10);
  if (isNaN(yr)) return String(startYear);
  return `${yr}–${(yr + 1).toString().slice(-2)}`;
}

/**
 * Formats duration from minutes or seconds.
 * @param {number} minutes
 * @returns {string} e.g. "2h 30m" or "45m"
 */
export function formatDuration(minutes) {
  if (minutes === null || minutes === undefined || isNaN(minutes)) return '—';
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

/**
 * Formats time string (HH:MM AM/PM).
 * @param {string|Date} timeValue
 * @returns {string}
 */
export function formatTime(timeValue) {
  if (!timeValue) return '—';
  if (typeof timeValue === 'string' && timeValue.match(/^\d{1,2}:\d{2}/)) {
    const [h, m] = timeValue.split(':');
    const hour = parseInt(h, 10);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const formattedHour = hour % 12 || 12;
    return `${formattedHour}:${m.slice(0, 2)} ${ampm}`;
  }
  const date = new Date(timeValue);
  if (isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}
