/**
 * ไฟล์กลางจัดการแปลงวันที่ พ.ศ. / ค.ศ. ให้เป็นมาตรฐาน ค.ศ. (AD)
 * รองรับ:
 * - '2569-11-25' -> '2026-11-25'
 * - '25/11/2569' -> '2026-11-25'
 * - '2569-10-28 02:01:52' -> '2026-10-28 02:01:52'
 * - '2026-11-25' -> '2026-11-25'
 */

function pad2(num) {
  return String(num).padStart(2, '0');
}

/**
 * แปลงปี พ.ศ. เป็น ค.ศ. (หากปี > 2400 จะลบ 543)
 * @param {number|string} year
 * @returns {number}
 */
export function normalizeYearToAD(year) {
  const y = parseInt(year, 10);
  if (Number.isNaN(y)) return NaN;
  return y > 2400 ? y - 543 : y;
}

/**
 * แปลงสตริงวันที่ (พ.ศ. หรือ ค.ศ.) ให้เป็น Date Object มาตรฐาน ค.ศ. (เวลา 00:00:00)
 * @param {string|Date|null|undefined} input
 * @returns {Date|null}
 */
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

  // แยกส่วนวันที่ออกจากเวลา (กรณีมี ' 02:01:52' หรือ 'T02:01:52')
  const datePart = raw.split(/[\sT]/)[0];

  // รูปแบบ YYYY-MM-DD หรือ YYYY/MM/DD
  const ymdMatch = datePart.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymdMatch) {
    const year = normalizeYearToAD(ymdMatch[1]);
    const month = parseInt(ymdMatch[2], 10) - 1;
    const day = parseInt(ymdMatch[3], 10);
    const date = new Date(year, month, day);
    date.setHours(0, 0, 0, 0);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  // รูปแบบ DD/MM/YYYY หรือ DD-MM-YYYY
  const dmyMatch = datePart.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10) - 1;
    const year = normalizeYearToAD(dmyMatch[3]);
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

/**
 * แปลงสตริงวันที่ (พ.ศ. หรือ ค.ศ.) ให้แสดงผลเป็นรูปแบบ ค.ศ. 'YYYY-MM-DD'
 * (หากมีเวลาต่อท้ายและ preserveTime = true จะคงเวลาไว้ เช่น '2026-10-28 02:01:52')
 * @param {string|Date|null|undefined} input
 * @param {{ fallback?: string, preserveTime?: boolean }} options
 * @returns {string}
 */
export function formatDateToAD(
  input,
  { fallback = '-', preserveTime = false } = {}
) {
  if (!input) return fallback;
  const raw = String(input).trim();
  if (!raw || raw === '-' || raw === '0000-00-00') return fallback;

  const parsed = parseToADDate(raw);
  if (!parsed) return raw;

  const ymd = `${parsed.getFullYear()}-${pad2(parsed.getMonth() + 1)}-${pad2(
    parsed.getDate()
  )}`;

  if (preserveTime) {
    const timeMatch = raw.match(/[\sT](\d{2}:\d{2}(?::\d{2})?)/);
    if (timeMatch) {
      return `${ymd} ${timeMatch[1]}`;
    }
  }

  return ymd;
}

export default {
  normalizeYearToAD,
  parseToADDate,
  formatDateToAD
};
