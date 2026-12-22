import createSafetyApiClient from 'src/utils/safetyApiClient';
import { AUTH_CSRF_HEADER } from 'src/config';

/**
 * "คะแนนความประพฤติ" (OPERATION CONTROL): the Backend reads the drivers from the ERP
 * and forwards the score calls to KPN DRIVER with its own server-side token.
 * OP works in points (50 = the driver's 10, 1 point = 0.2).
 */
const client = createSafetyApiClient({ withCredentials: true });
const CSRF_TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const COMPANY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._&()-]{0,99}$/;
const CODE_PATTERN = /^[A-Za-z0-9-]{2,20}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const REF_PATTERN = /^[A-Za-z0-9._:-]{1,64}$/;

export const FULL_POINTS = 50;

function readEnvelope(response) {
  const envelope = response && response.data;
  if (!envelope || envelope.status !== 'success' || !envelope.data
    || typeof envelope.data !== 'object') {
    throw new Error('Conduct service returned an invalid response.');
  }
  return envelope.data;
}

const text = (value) => (typeof value === 'string' && value !== '' ? value : null);
const date = (value) => (typeof value === 'string' && DATE_PATTERN.test(value) ? value : null);
const count = (value) => (Number.isInteger(value) && value >= 0 ? value : 0);

/** points 0–50, else the fallback */
export function pointsOf(value, fallback = FULL_POINTS) {
  return Number.isInteger(value) && value >= 0 && value <= FULL_POINTS ? value : fallback;
}

/** OP points → the driver's score out of 10 as text ("9.8", "10") */
export function scoreText(points) {
  const score = Math.round(points * 2) / 10;
  return Number.isInteger(score) ? String(score) : score.toFixed(1);
}

function normalizeCase(value) {
  if (!value || typeof value !== 'object') return null;
  const { key, label } = value;
  const { min } = value;
  const { max } = value;
  if (typeof key !== 'string' || typeof label !== 'string' || !Number.isInteger(min)
    || !Number.isInteger(max) || min < 1 || max < min || max > FULL_POINTS) {
    return null;
  }
  return {
    key, label, kind: value.kind === 'add' ? 'add' : 'deduct', min, max
  };
}

export function normalizeEntry(value) {
  if (!value || typeof value !== 'object' || typeof value.ref !== 'string' || !Number.isInteger(value.points)) {
    return null;
  }
  return {
    ref: value.ref,
    kind: value.kind === 'add' ? 'add' : 'deduct',
    points: value.points,
    reason: typeof value.reason === 'string' ? value.reason : '',
    date: date(value.date),
    givenBy: text(value.givenBy),
    createdAt: text(value.createdAt)
  };
}

export async function fetchConductFactories() {
  const response = await client.get('/api/conduct/factories', { withCredentials: true });
  const data = readEnvelope(response);
  if (!Array.isArray(data.factories)) {
    throw new Error('Conduct service returned an invalid factory list.');
  }
  return {
    today: date(data.today),
    factories: data.factories
      .filter((row) => row && typeof row.company === 'string' && COMPANY_PATTERN.test(row.company))
      .map((row) => ({ company: row.company, drivers: count(row.drivers) })),
    cases: (Array.isArray(data.cases) ? data.cases : []).map(normalizeCase).filter(Boolean)
  };
}

export async function fetchConductDrivers(company) {
  if (typeof company !== 'string' || !COMPANY_PATTERN.test(company)) {
    throw new Error('Please choose a factory.');
  }
  const response = await client.get('/api/conduct/drivers', {
    withCredentials: true,
    params: { company }
  });
  const data = readEnvelope(response);
  if (!Array.isArray(data.drivers)) {
    throw new Error('Conduct service returned an invalid driver list.');
  }
  return data.drivers
    .filter((row) => row && typeof row.employeeCode === 'string' && CODE_PATTERN.test(row.employeeCode))
    .map((row) => ({
      employeeCode: row.employeeCode,
      name: text(row.name) || '-',
      points: pointsOf(row.points),
      deducted: count(row.deducted),
      added: count(row.added),
      lastDate: date(row.lastDate)
    }));
}

export async function fetchConductHistory(employeeCode) {
  if (typeof employeeCode !== 'string' || !CODE_PATTERN.test(employeeCode)) {
    throw new Error('Invalid employee code.');
  }
  const response = await client.get('/api/conduct/history', {
    withCredentials: true,
    params: { employeeCode }
  });
  const data = readEnvelope(response);
  return {
    employeeCode: text(data.employeeCode) || employeeCode,
    name: text(data.name),
    points: pointsOf(data.points),
    entries: (Array.isArray(data.entries) ? data.entries : []).map(normalizeEntry).filter(Boolean)
  };
}

function csrfHeaders(csrfToken) {
  if (typeof csrfToken !== 'string' || !CSRF_TOKEN_PATTERN.test(csrfToken)) {
    throw new Error('A verified account session is required for this action.');
  }
  return {
    'Content-Type': 'application/json',
    [AUTH_CSRF_HEADER]: csrfToken
  };
}

/** A random id made once per dialog: a resend of the same entry is counted once. */
export function newRequestId() {
  const bytes = new Uint8Array(16);
  const cryptoApi = typeof window !== 'undefined' ? (window.crypto || window.msCrypto) : null;
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    cryptoApi.getRandomValues(bytes);
  } else {
    // only an idempotency id (not a secret): a weaker random is fine where Web Crypto is missing
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Deduct or add points. Who recorded it is taken by the Backend from the signed-in session,
 * never sent from here.
 * The driver sees the reason (not who recorded it).
 */
export async function recordConduct({
  employeeCode, kind, points, reason, date: day, requestId
}, csrfToken) {
  const headers = csrfHeaders(csrfToken);
  const cleanReason = typeof reason === 'string' ? reason.trim() : '';
  if (cleanReason === '') {
    throw new Error('Reason is required.');
  }
  if (cleanReason.length > 255) {
    throw new Error('Reason is too long.');
  }
  if (!Number.isInteger(points) || points < 1 || points > FULL_POINTS) {
    throw new Error(`Points must be 1-${FULL_POINTS}.`);
  }
  const response = await client.post('/api/conduct/record', {
    employeeCode,
    kind: kind === 'add' ? 'add' : 'deduct',
    points,
    reason: cleanReason,
    date: day,
    requestId
  }, { withCredentials: true, headers });
  const data = readEnvelope(response);
  return {
    duplicate: data.duplicate === true,
    points: pointsOf(data.points),
    entry: normalizeEntry(data.entry)
  };
}

/** Cancel an entry recorded by mistake; the score is counted again. */
export async function cancelConduct({ employeeCode, ref }, csrfToken) {
  const headers = csrfHeaders(csrfToken);
  if (typeof ref !== 'string' || !REF_PATTERN.test(ref)) {
    throw new Error('Invalid entry.');
  }
  const response = await client.post('/api/conduct/cancel', { employeeCode, ref }, { withCredentials: true, headers });
  const data = readEnvelope(response);
  return { points: pointsOf(data.points) };
}

/** The Backend error code of a failed call, or null (network error, invalid answer). */
export function conductErrorCode(error) {
  const code = error && error.response && error.response.data
    && error.response.data.data && error.response.data.data.code;
  return typeof code === 'string' ? code : null;
}

const ERROR_MESSAGES = {
  CONDUCT_DRIVER_NOT_FOUND: 'ไม่พบพนักงานขับรถคนนี้ในระบบ ERP (อาจลาออกแล้ว)',
  CONDUCT_ENTRY_NOT_FOUND: 'ไม่พบรายการนี้ (อาจถูกยกเลิกไปแล้ว)',
  CONDUCT_SERVICE_UNAVAILABLE: 'เชื่อมต่อระบบคะแนนไม่ได้ ลองใหม่อีกครั้ง',
  TRIP_SERVICE_UNAVAILABLE: 'เชื่อมต่อระบบ KPN DRIVER ไม่ได้ ลองใหม่อีกครั้ง',
  TRIP_ACCESS_UNAVAILABLE: 'เมนูนี้ยังไม่เปิดใช้งาน',
  PERMISSION_DENIED: 'บัญชีนี้ไม่มีสิทธิ์ใช้งานเมนูนี้ หรือไม่ได้ดูแลบริษัทนี้',
  AUTHENTICATION_REQUIRED: 'กรุณาเข้าสู่ระบบใหม่',
  INVALID_REQUEST: 'ข้อมูลที่ส่งไม่ถูกต้อง'
};

export function conductErrorMessage(code, fallback = 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง') {
  return (code && ERROR_MESSAGES[code]) || fallback;
}
