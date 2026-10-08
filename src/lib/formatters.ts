/**
 * QTracker Formatting Utilities
 * Handles academic performance metrics, dates, and times cleanly.
 */

/**
 * Formats total duration in minutes into a clean human string (e.g., "2h 30m" or "45m").
 */
export function formatDuration(minutes: number | null | undefined): string {
  if (minutes == null || isNaN(minutes) || minutes < 0) {
    return '0m';
  }
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const remainingMinutes = total % 60;

  if (hours === 0) {
    return `${remainingMinutes}m`;
  }
  if (remainingMinutes === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${remainingMinutes}m`;
}

/**
 * Formats a metric percentage cleanly.
 * Returns "N/A" if value is null or undefined, preserving analytical truth.
 */
export function formatPercentage(
  value: number | null | undefined,
  fallback: string = 'N/A'
): string {
  if (value == null || isNaN(value)) {
    return fallback;
  }
  return `${value.toFixed(1)}%`;
}

/**
 * Formats numeric question counts with locale separators.
 */
export function formatCount(
  value: number | null | undefined,
  fallback: string = '0'
): string {
  if (value == null || isNaN(value)) {
    return fallback;
  }
  return new Intl.NumberFormat().format(value);
}

/**
 * Formats an ISO date string (YYYY-MM-DD) into a localized friendly date.
 */
export function formatDate(
  isoDate: string | null | undefined,
  options: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }
): string {
  if (!isoDate) return '—';
  try {
    const [year, month, day] = isoDate.split('-').map(Number);
    if (!year || !month || !day) return isoDate;
    const date = new Date(year, month - 1, day);
    return new Intl.DateTimeFormat('en-US', options).format(date);
  } catch {
    return isoDate;
  }
}
