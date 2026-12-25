/**
 * Pure helpers for "คะแนนความประพฤติ" (no React, no API), so the rules are easy to test.
 * Out of 100: everyone starts at 100, OP and the driver see the same number.
 */
import { FULL_SCORE } from 'src/services/conductService';

export { FULL_SCORE };

/** below this score a driver is flagged in red */
export const LOW_SCORE = 70;

export const FILTERS = [
  { key: 'all', label: 'ทั้งหมด' },
  { key: 'deducted', label: 'ถูกหักแล้ว' },
  { key: 'low', label: 'ต่ำกว่า 70' }
];

/** −12 / +2 as text */
export function changeText(kind, amount) {
  return `${kind === 'add' ? '+' : '−'}${amount}`;
}

/** red below 70, orange below 100, green at 100 */
export function scoreColor(score) {
  if (score < LOW_SCORE) return '#DC2626';
  if (score < FULL_SCORE) return '#D97706';
  return '#16A34A';
}

/** The score after an entry, kept 0–100 like KPN DRIVER. */
export function scoreAfter(score, kind, amount) {
  return kind === 'add' ? Math.min(FULL_SCORE, score + amount) : Math.max(0, score - amount);
}

/**
 * The allowed amount of the dialog: a suggested case's range, else 1–100
 * (an add: at most what was lost).
 */
export function amountRange(kind, chosenCase, currentScore) {
  if (kind === 'add') {
    return { min: 1, max: Math.max(1, FULL_SCORE - currentScore) };
  }
  if (chosenCase) {
    return { min: chosenCase.min, max: chosenCase.max };
  }
  return { min: 1, max: FULL_SCORE };
}

export function clamp(value, { min, max }) {
  if (!Number.isInteger(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/** The amount typed by OP, or null when it is not a whole number in the range. */
export function amountOf(typed, { min, max }) {
  if (!/^\d{1,3}$/.test(typed)) return null;
  const amount = Number(typed);
  return amount >= min && amount <= max ? amount : null;
}

/** "10–14" / "2" */
export function rangeText({ min, max }) {
  return min === max ? String(min) : `${min}–${max}`;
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
    full: drivers.filter((driver) => driver.score >= FULL_SCORE).length,
    deducted: drivers.filter((driver) => driver.score < FULL_SCORE).length,
    low: drivers.filter((driver) => driver.score < LOW_SCORE).length
  };
}

export function filterDrivers(drivers, { filter = 'all', search = '' } = {}) {
  const needle = search.trim().toLocaleLowerCase();
  return drivers.filter((driver) => {
    if (filter === 'deducted' && driver.score >= FULL_SCORE) return false;
    if (filter === 'low' && driver.score >= LOW_SCORE) return false;
    if (needle === '') return true;
    return driver.employeeCode.toLocaleLowerCase().includes(needle)
      || driver.name.toLocaleLowerCase().includes(needle);
  });
}
