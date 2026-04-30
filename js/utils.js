/**
 * Format an ISO date string as "lunes, 5 de mayo de 2025" (es-MX locale).
 * Accepts YYYY-MM-DD or full ISO strings.
 */
export function formatDate(isoDate) {
  if (!isoDate) return '';
  // Parse as local date to avoid UTC offset shifting the day
  const [y, m, d] = String(isoDate).split('T')[0].split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('es-MX', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * Format an ISO date string as "05/05/2025".
 */
export function formatDateShort(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = String(isoDate).split('T')[0].split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Format "HH:MM" → "10:30 AM" (12-hour format).
 */
export function formatTime(hhmm) {
  if (!hhmm) return '';
  const [hStr, mStr] = String(hhmm).split(':');
  let h = parseInt(hStr, 10);
  const m = mStr || '00';
  const period = h >= 12 ? 'PM' : 'AM';
  if (h === 0) h = 12;
  else if (h > 12) h -= 12;
  return `${h}:${m} ${period}`;
}

const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/**
 * Returns day name for 0=Sunday … 6=Saturday.
 */
export function getDayName(n) {
  return DAY_NAMES[n] ?? '';
}

/**
 * Returns tomorrow's date as YYYY-MM-DD string (local time).
 */
export function getTomorrow() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toISODate(d);
}

/**
 * Accepts a Date object or date string and returns YYYY-MM-DD.
 */
export function toISODate(dateOrStr) {
  if (!dateOrStr) return '';
  const d = dateOrStr instanceof Date ? dateOrStr : new Date(dateOrStr);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Debounce: returns a function that delays invoking fn until after `delay` ms
 * have elapsed since the last call.
 */
export function debounce(fn, delay = 300) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

/**
 * Get initials from a full name (up to 2 characters).
 */
export function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * Capitalise the first letter of a string.
 */
export function capitalize(str = '') {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
