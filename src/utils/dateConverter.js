function pad2(num) {
  return String(num).padStart(2, '0');
}

export function normalizeYearToAD(year) {
  const y = parseInt(year, 10);
  if (Number.isNaN(y)) return NaN;
  return y > 2400 ? y - 543 : y;
}

function isValidDateParts(year, month, day) {
  if (!Number.isInteger(year) || month < 0 || month > 11 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(year, month, day);
  return date.getFullYear() === year
    && date.getMonth() === month
    && date.getDate() === day;
}

export function parseToADDate(input) {
  if (!input) return null;

  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    const d = new Date(input.getTime());
    const normalizedYear = normalizeYearToAD(d.getFullYear());
    d.setFullYear(normalizedYear);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  const raw = String(input).trim();
  if (!raw || raw === '-' || raw === '0000-00-00') return null;

  const datePart = raw.split(/[\sT]/)[0];

  const ymdMatch = datePart.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymdMatch) {
    const year = normalizeYearToAD(ymdMatch[1]);
    const month = parseInt(ymdMatch[2], 10) - 1;
    const day = parseInt(ymdMatch[3], 10);
    if (!isValidDateParts(year, month, day)) return null;
    const date = new Date(year, month, day);
    date.setHours(0, 0, 0, 0);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const dmyMatch = datePart.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10) - 1;
    const year = normalizeYearToAD(dmyMatch[3]);
    if (!isValidDateParts(year, month, day)) return null;
    const date = new Date(year, month, day);
    date.setHours(0, 0, 0, 0);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const fallback = new Date(raw);
  if (Number.isNaN(fallback.getTime())) return null;
  fallback.setFullYear(normalizeYearToAD(fallback.getFullYear()));
  fallback.setHours(0, 0, 0, 0);
  return fallback;
}

export function formatDateToAD(
  input,
  { fallback = '-', preserveTime = false } = {}
) {
  if (!input) return fallback;
  const raw = String(input).trim();
  if (!raw || raw === '-' || raw === '0000-00-00') return fallback;

  const parsed = parseToADDate(raw);
  if (!parsed) return fallback;

  const displayDate = `${pad2(parsed.getDate())}/${pad2(parsed.getMonth() + 1)}/${parsed.getFullYear()}`;

  if (preserveTime) {
    const timeMatch = raw.match(/[\sT](\d{2}:\d{2}(?::\d{2})?)/);
    if (timeMatch) {
      return `${displayDate} ${timeMatch[1]}`;
    }
  }

  return displayDate;
}

export default {
  normalizeYearToAD,
  parseToADDate,
  formatDateToAD
};
