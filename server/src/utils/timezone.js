const DEFAULT_TZ = 'Asia/Kolkata';

/**
 * Parses an ISO string or Date into a valid UTC Date instance.
 */
export function toUtcDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
}

/**
 * Formats a UTC Date into Asia/Kolkata (IST) for human-readable notifications and emails.
 */
export function formatIST(value, timeZone = DEFAULT_TZ) {
  const date = toUtcDate(value);
  if (!date) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
    hour12: true,
  }).format(date);
}
