const DEFAULT_TZ = 'Asia/Kolkata';

export function formatDateTimeIST(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: DEFAULT_TZ,
    dateStyle: 'medium',
    timeStyle: 'short',
    hour12: true,
  }).format(date);
}

export function formatRelativeDeadline(value) {
  if (!value) return '';
  const diffMs = new Date(value).getTime() - Date.now();
  const absHours = Math.abs(diffMs) / (1000 * 60 * 60);
  if (absHours < 24) {
    const hrs = Math.round(absHours);
    return diffMs >= 0 ? `Due in ${hrs}h` : `${hrs}h overdue`;
  }
  const days = Math.round(absHours / 24);
  return diffMs >= 0 ? `Due in ${days}d` : `${days}d overdue`;
}

export function toDatetimeLocalValue(isoValue) {
  if (!isoValue) return '';
  const d = new Date(isoValue);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
