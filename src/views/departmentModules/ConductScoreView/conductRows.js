/**
 * Pure helpers for "คะแนนความประพฤติ" (no React, no API), so the rules are easy to test.
 * OP works in points: 50 = the driver's 10, 1 point = 0.2.
 */
import { FULL_POINTS, scoreText } from 'src/services/conductService';

export { FULL_POINTS, scoreText };

/** below this many points (= 7/10) a driver is flagged in red */
export const LOW_POINTS = 35;

export const FILTERS = [
  { key: 'all', label: 'ทั้งหมด' },
  { key: 'deducted', label: 'ถูกหักแล้ว' },
  { key: 'low', label: 'ต่ำกว่า 7' }
];

/** −1.2 / +0.2 as text, for n points */
export function changeText(kind, points) {
  return `${kind === 'add' ? '+' : '−'}${scoreText(points)}`;
}

/** red below 7, orange below 10, green at 10 */
export function scoreColor(points) {
  if (points < LOW_POINTS) return '#DC2626';
  if (points < FULL_POINTS) return '#D97706';
  return '#16A34A';
}

/** The points after an entry, clamped 0–50 like KPN DRIVER. */
export function pointsAfter(points, kind, change) {
  return kind === 'add' ? Math.min(FULL_POINTS, points + change) : Math.max(0, points - change);
}

/**
 * The allowed points of the dialog: a suggested case's range, else 1–50
 * (an add: at most what was lost).
 */
export function pointsRange(kind, chosenCase, currentPoints) {
  if (kind === 'add') {
    return { min: 1, max: Math.max(1, FULL_POINTS - currentPoints) };
  }
  if (chosenCase) {
    return { min: chosenCase.min, max: chosenCase.max };
  }
  return { min: 1, max: FULL_POINTS };
}

export function clamp(value, { min, max }) {
  if (!Number.isInteger(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/** "5–7 แต้ม · −1.0–1.4" / "1 แต้ม · −0.2" */
export function caseRangeText(chosenCase) {
  const { min, max } = chosenCase;
  if (min === max) return `${min} แต้ม · −${scoreText(min)}`;
  return `${min}–${max} แต้ม · −${(min / 5).toFixed(1)}–${(max / 5).toFixed(1)}`;
}

/** The reason sent to KPN DRIVER (the driver reads it): the case's name, then the detail. */
export function reasonOf(chosenCase, detail) {
  const text = (detail || '').trim().replace(/\s+/g, ' ');
  if (!chosenCase) return text;
  return text === '' ? chosenCase.label : `${chosenCase.label} · ${text}`;
}

export function summaryOf(drivers) {
  return {
    total: drivers.length,
    full: drivers.filter((driver) => driver.points >= FULL_POINTS).length,
    deducted: drivers.filter((driver) => driver.points < FULL_POINTS).length,
    low: drivers.filter((driver) => driver.points < LOW_POINTS).length
  };
}

export function filterDrivers(drivers, { filter = 'all', search = '' } = {}) {
  const needle = search.trim().toLocaleLowerCase();
  return drivers.filter((driver) => {
    if (filter === 'deducted' && driver.points >= FULL_POINTS) return false;
    if (filter === 'low' && driver.points >= LOW_POINTS) return false;
    if (needle === '') return true;
    return driver.employeeCode.toLocaleLowerCase().includes(needle)
      || driver.name.toLocaleLowerCase().includes(needle);
  });
}
