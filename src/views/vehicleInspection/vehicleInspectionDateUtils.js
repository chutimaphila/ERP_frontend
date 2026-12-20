const BANGKOK_TIME_ZONE = 'Asia/Bangkok';
// Gregorian years across the ERP (docs/vehicle-inspection-scope.md).
const THAI_LOCALE = 'th-TH-u-ca-gregory-nu-latn';

function getBangkokDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BANGKOK_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric'
  }).formatToParts(date);
  return parts.reduce((result, part) => (part.type === 'literal'
    ? result
    : { ...result, [part.type]: Number(part.value) }), {});
}

export function getCurrentBangkokYear(date = new Date()) {
  return getBangkokDateParts(date).year;
}

export function getCurrentBangkokMonth(date = new Date()) {
  return getBangkokDateParts(date).month;
}

export function getBangkokDateString(date = new Date()) {
  const parts = getBangkokDateParts(date);
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

// th-TH prints the era ("ค.ศ.") for Gregorian dates; the ERP shows plain Gregorian years.
function formatWithoutEra(options, date) {
  return new Intl.DateTimeFormat(THAI_LOCALE, { timeZone: BANGKOK_TIME_ZONE, ...options })
    .formatToParts(date)
    .filter((part) => part.type !== 'era')
    .map((part) => part.value)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseDateOnly(value) {
  if (typeof value === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      const validation = new Date(Date.UTC(year, month - 1, day, 12));
      if (validation.getUTCFullYear() !== year
        || validation.getUTCMonth() !== month - 1
        || validation.getUTCDate() !== day) return null;
      return validation;
    }
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatThaiInspectionDate(value) {
  if (value === null || value === undefined || value === '') return '-';
  const date = parseDateOnly(value);
  if (!date) return '-';
  return formatWithoutEra({ day: 'numeric', month: 'long', year: 'numeric' }, date);
}

/** e.g. "18 ธ.ค. 2026" */
export function formatThaiInspectionShortDate(value) {
  const date = value ? parseDateOnly(value) : null;
  return date ? formatWithoutEra({ day: 'numeric', month: 'short', year: 'numeric' }, date) : '-';
}

export function formatThaiInspectionDateTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return formatWithoutEra({
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  }, date);
}

export const THAI_MONTH_NAMES = Array.from({ length: 12 }, (_, index) => (
  new Intl.DateTimeFormat('th-TH', { timeZone: BANGKOK_TIME_ZONE, month: 'long' })
    .format(new Date(Date.UTC(2020, index, 15, 12)))
));
