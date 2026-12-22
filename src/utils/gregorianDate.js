// Form dates are saved as C.E. (owner request 2026-12-22);
// the backend refuses years outside 1900-2100.
export const DATE_INPUT_LIMITS = { min: '1900-01-01', max: '2100-12-31' };

/** Thai message when a YYYY-MM-DD value uses a B.E. (e.g. 2569) or implausible year, else ''. */
export function gregorianYearError(value, label) {
  if (!value) return '';
  const year = Number(String(value).slice(0, 4));
  if (year >= 1900 && year <= 2100) return '';
  return `${label}: กรุณากรอกปีเป็น ค.ศ. (เช่น ${new Date().getFullYear()} ไม่ใช่ ${new Date().getFullYear() + 543})`;
}
