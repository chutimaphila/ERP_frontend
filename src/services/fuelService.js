import createSafetyApiClient from 'src/utils/safetyApiClient';
import { AUTH_CSRF_HEADER } from 'src/config';

/**
 * "จัดการน้ำมัน" (2026-12-24): the fuel fills drivers save in the K-PATT Driver app, every change
 * made afterwards, confirming a fill (2026-12-28), and the fuel cards. The Backend forwards the
 * calls to KPN DRIVER with its server-side token.
 */
const client = createSafetyApiClient({ withCredentials: true });
const CSRF_TOKEN_PATTERN = /^[a-f0-9]{64}$/;

const text = (value) => (typeof value === 'string' && value !== '' ? value : null);
const number = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null);

function readEnvelope(response) {
  const envelope = response && response.data;
  if (!envelope || envelope.status !== 'success') {
    throw new Error('Fuel service returned an invalid response.');
  }
  return envelope.data || {};
}

const EDITED_FIELDS = ['filledAt', 'odometer', 'liters', 'amount', 'billNo', 'card', 'station'];

function editOf(edit) {
  if (!edit || !text(edit.at) || !Array.isArray(edit.changes)) return null;
  const by = edit.by || {};
  return {
    at: edit.at,
    driverName: text(by.name),
    employeeCode: text(by.employeeCode),
    office: by.office === true,
    changes: edit.changes.filter((change) => change && EDITED_FIELDS.includes(change.field))
  };
}

function recordOf(row) {
  if (!row || !Number.isInteger(row.id) || !text(row.filledAt)) return null;
  const driver = row.driver || {};
  return {
    id: row.id,
    filledAt: row.filledAt,
    savedAt: text(row.savedAt),
    company: text(row.company),
    busNo: text(row.busNo),
    plate: text(row.plate),
    driverName: text(driver.name),
    employeeCode: text(driver.employeeCode),
    odometer: number(row.odometer),
    previousOdometer: number(row.previousOdometer),
    liters: number(row.liters) || 0,
    amount: number(row.amount) || 0,
    billNo: text(row.billNo),
    card: row.card && Number.isInteger(row.card.id)
      ? { id: row.card.id, name: text(row.card.name) } : null,
    station: text(row.station),
    billedBy: text(row.billedBy),
    billedAt: text(row.billedAt),
    edits: (Array.isArray(row.edits) ? row.edits : []).map(editOf).filter(Boolean)
  };
}

function cardOf(row) {
  if (!row || !Number.isInteger(row.id) || !text(row.name)) return null;
  return {
    id: row.id,
    name: row.name,
    number: text(row.number) || '',
    issuedOn: text(row.issuedOn),
    expiresOn: text(row.expiresOn),
    amount: number(row.amount) || 0,
    note: text(row.note) || '',
    usedThisMonth: number(row.usedThisMonth) || 0,
    fillsThisMonth: number(row.fillsThisMonth) || 0
  };
}

function listOf(value, normalize) {
  if (!Array.isArray(value)) throw new Error('Fuel service returned an invalid response.');
  return value.map(normalize).filter(Boolean);
}

/** The fills of these days (at most 93), newest first */
export async function fetchFuelRecords({ from, to }) {
  const response = await client.get('/api/fuel/records', { withCredentials: true, params: { from, to } });
  return listOf(readEnvelope(response).records, recordOf);
}

export async function fetchFuelCards() {
  const response = await client.get('/api/fuel/cards', { withCredentials: true });
  return listOf(readEnvelope(response).cards, cardOf);
}

async function post(path, body, csrfToken) {
  if (typeof csrfToken !== 'string' || !CSRF_TOKEN_PATTERN.test(csrfToken)) {
    throw new Error('A verified account session is required for this action.');
  }
  const response = await client.post(path, body, {
    withCredentials: true,
    headers: { 'Content-Type': 'application/json', [AUTH_CSRF_HEADER]: csrfToken }
  });
  return readEnvelope(response);
}

/** Confirms a fill: its petrol station, and what the driver typed wrong */
export async function saveFuelBill({
  id, billNo, cardId, station, odometer
}, csrfToken) {
  await post('/api/fuel/bill', {
    id, billNo: billNo.trim(), cardId, station, odometer
  }, csrfToken);
}

/** id null = a new card */
export async function saveFuelCard({
  id, name, number: cardNumber, issuedOn, expiresOn, amount, note
}, csrfToken) {
  await post('/api/fuel/card', {
    id: id || null,
    name: name.trim(),
    number: cardNumber.trim(),
    issuedOn,
    expiresOn,
    amount,
    note: note.trim() || null
  }, csrfToken);
}

const ERROR_MESSAGES = {
  FUEL_NOT_FOUND: 'ไม่พบรายการนี้แล้ว คนขับอาจลบไป กดโหลดใหม่',
  FUEL_CARD_NOT_FOUND: 'ไม่พบบัตรนี้ กดโหลดใหม่แล้วเลือกอีกครั้ง',
  FUEL_CARD_NAME_TAKEN: 'มีบัตรชื่อนี้แล้ว (VIP3 กับ VIP03 ถือว่าเป็นใบเดียวกัน)',
  FUEL_DUPLICATE: 'รถคันนี้มีรายการวันเวลาและเลขไมล์นี้อยู่แล้ว',
  INVALID_REQUEST: 'ข้อมูลบางช่องไม่ถูกต้อง ตรวจสอบอีกครั้ง',
  PERMISSION_DENIED: 'บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้',
  AUTHENTICATION_REQUIRED: 'หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่'
};

export function fuelErrorMessage(error) {
  const data = error && error.response && error.response.data && error.response.data.data;
  const km = data && Number.isInteger(data.limit) ? ` (${data.limit.toLocaleString('en-US')} กม.)` : '';
  if (data && data.code === 'FUEL_ODOMETER_TOO_LOW') return `เลขไมล์ต้องไม่ต่ำกว่าครั้งก่อน${km}`;
  if (data && data.code === 'FUEL_ODOMETER_TOO_HIGH') return `เลขไมล์ต้องไม่สูงกว่าครั้งถัดไป${km}`;
  return (data && ERROR_MESSAGES[data.code]) || 'ติดต่อระบบน้ำมันไม่ได้ตอนนี้ ลองอีกครั้ง';
}
