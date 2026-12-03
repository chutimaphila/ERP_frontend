const BANGKOK_TIME_ZONE = 'Asia/Bangkok';
const THAI_LOCALE = 'th-TH-u-ca-buddhist-nu-latn';

export function gregorianToBuddhistYear(year) {
  return Number.isInteger(year) ? year + 543 : null;
}

export function buddhistToGregorianYear(year) {
  return Number.isInteger(year) ? year - 543 : null;
}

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

export function getCurrentBuddhistYear(date = new Date()) {
  return gregorianToBuddhistYear(getBangkokDateParts(date).year);
}

export function getCurrentBangkokMonth(date = new Date()) {
  return getBangkokDateParts(date).month;
}

export function getBangkokDateString(date = new Date()) {
  const parts = getBangkokDateParts(date);
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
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
  return new Intl.DateTimeFormat(THAI_LOCALE, {
    timeZone: BANGKOK_TIME_ZONE,
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(date);
}

export function formatThaiInspectionDateTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat(THAI_LOCALE, {
    timeZone: BANGKOK_TIME_ZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

export function formatThaiInspectionMonthYear(year, month) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return '';
  const gregorianYear = buddhistToGregorianYear(year);
  const date = new Date(Date.UTC(gregorianYear, month - 1, 15, 12));
  const formatted = new Intl.DateTimeFormat(THAI_LOCALE, {
    timeZone: BANGKOK_TIME_ZONE,
    month: 'long',
    year: 'numeric'
  }).format(date);
  return formatted;
}

export const THAI_MONTH_NAMES = Array.from({ length: 12 }, (_, index) => (
  new Intl.DateTimeFormat('th-TH', { timeZone: BANGKOK_TIME_ZONE, month: 'long' })
    .format(new Date(Date.UTC(2020, index, 15, 12)))
));
