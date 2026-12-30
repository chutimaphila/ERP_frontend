import createSafetyApiClient from 'src/utils/safetyApiClient';
import { AUTH_CSRF_HEADER } from 'src/config';
import { extraNoOf } from 'src/utils/extraVehicle';
import { signatureOf } from 'src/utils/tripSignature';

/**
 * "ลิงก์รถเสริม" (OPERATION CONTROL, 2026-12-22): OP makes a link + 3-digit code for an extra
 * vehicle's day (รถเสริม) and sends both to its outside driver, who confirms each round from the
 * link. The Backend forwards these calls to KPN DRIVER with its own server-side token; the code
 * only comes back from the POST calls (Origin + CSRF), never from the list.
 */
const client = createSafetyApiClient({ withCredentials: true });
const CSRF_TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const COMPANY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._&()-]{0,99}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
// OP may type a plate as the bus number ("ฮธ5759", 2026-12-25): any text the Backend takes
const BUS_MAX_LENGTH = 20;
const ROUND_STATUSES = ['upcoming', 'open', 'confirmed', 'missed', 'cut'];
const LINK_STATES = ['active', 'locked', 'revoked', 'expired'];

const text = (value) => (typeof value === 'string' && value !== '' ? value : null);
const count = (value) => (Number.isInteger(value) && value >= 0 ? value : 0);

function readEnvelope(response) {
  const envelope = response && response.data;
  if (!envelope || envelope.status !== 'success' || !envelope.data
    || typeof envelope.data !== 'object') {
    throw new Error('Extra link service returned an invalid response.');
  }
  return envelope.data;
}

/** A link as the list shows it (never the code), or null. */
export function normalizeLink(value) {
  if (!value || typeof value !== 'object' || !Number.isInteger(value.id)) return null;
  return {
    id: value.id,
    company: text(value.company),
    date: text(value.date),
    busNo: text(value.busNo),
    driverName: text(value.driverName),
    plate: text(value.plate),
    state: LINK_STATES.includes(value.state) ? value.state : 'expired',
    validUntil: text(value.validUntil),
    lastLoginAt: text(value.lastLoginAt),
    createdBy: text(value.createdBy),
    createdAt: text(value.createdAt),
    // the driver signed the end of the day through this link (2026-12-30)
    signed: value.signed === true
  };
}

/** That OP made the vehicle's payment slip (ใบส่งบัญชี, 2026-12-28), never the account; or null. */
export function normalizeSlipMark(value) {
  if (!value || typeof value !== 'object' || !Number.isInteger(value.tripCount) || value.tripCount < 1) return null;
  return { tripCount: value.tripCount, by: text(value.by), at: text(value.at) };
}

/** One extra vehicle of GET /api/trip/extra-vehicles, or null when unusable. */
export function normalizeExtraVehicle(row) {
  const busNo = row && typeof row === 'object' ? text(row.busNo) : null;
  if (!busNo) return null;
  const rounds = Array.isArray(row.rounds) ? row.rounds : [];
  return {
    busNo,
    extraNo: extraNoOf(row.extraNo),
    passengerCount: count(row.passengerCount),
    confirmed: count(row.confirmed),
    total: count(row.total),
    rounds: rounds
      .filter((round) => round && typeof round === 'object' && ROUND_STATUSES.includes(round.status)
        && (round.direction === 'in' || round.direction === 'out'))
      .map((round) => ({
        roundTime: text(round.roundTime),
        direction: round.direction,
        route: text(round.route),
        from: text(round.from),
        to: text(round.to),
        passengerCount: count(round.passengerCount),
        status: round.status,
        confirmedAt: text(round.confirmedAt)
      })),
    link: normalizeLink(row.link),
    slip: normalizeSlipMark(row.slip)
  };
}

export async function fetchExtraVehicles({ company, date }) {
  if (typeof company !== 'string' || !COMPANY_PATTERN.test(company)) {
    throw new Error('Please choose a factory.');
  }
  if (typeof date !== 'string' || !DATE_PATTERN.test(date)) {
    throw new Error('Please choose a date.');
  }
  const response = await client.get('/api/trip/extra-vehicles', {
    withCredentials: true,
    params: { company, date }
  });
  const data = readEnvelope(response);
  if (!Array.isArray(data.vehicles)) {
    throw new Error('Extra link service returned an invalid vehicle list.');
  }
  return {
    company: data.company,
    date: data.date,
    today: typeof data.today === 'string' && DATE_PATTERN.test(data.today) ? data.today : null,
    vehicles: data.vehicles.map(normalizeExtraVehicle).filter(Boolean)
  };
}

async function post(path, body, csrfToken) {
  if (typeof csrfToken !== 'string' || !CSRF_TOKEN_PATTERN.test(csrfToken)) {
    throw new Error('A verified account session is required for this action.');
  }
  const response = await client.post(path, body, {
    withCredentials: true,
    headers: {
      'Content-Type': 'application/json',
      [AUTH_CSRF_HEADER]: csrfToken
    }
  });
  return readEnvelope(response);
}

/** { link, code, url } of a made / shown link. Links made before 2026-12-29 have 6 digits. */
function linkAnswer(data) {
  const link = normalizeLink(data.link);
  const code = typeof data.code === 'string' && /^(\d{3}|\d{6})$/.test(data.code) ? data.code : null;
  const url = typeof data.url === 'string' && /^https?:\/\//.test(data.url) ? data.url : null;
  if (!link || !code || !url) {
    throw new Error('Extra link service returned an invalid link.');
  }
  return { link, code, url };
}

const cleanOptional = (value, max) => {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (clean.length > max) throw new Error('Text is too long.');
  return clean === '' ? null : clean;
};

/**
 * Make the link + code for one extra vehicle's day (an earlier link of the same day stops
 * working). Who made it is taken by the Backend from the signed-in session.
 */
export async function createExtraLink({
  company, date, busNo, driverName, plate
}, csrfToken) {
  if (typeof busNo !== 'string' || busNo === '' || busNo.length > BUS_MAX_LENGTH) {
    throw new Error('Invalid bus number.');
  }
  const data = await post('/api/trip/extra-link', {
    company,
    date,
    busNo,
    driverName: cleanOptional(driverName, 200),
    plate: cleanOptional(plate, 30)
  }, csrfToken);
  return linkAnswer(data);
}

/** The link + code again, to send to the driver once more. */
export async function showExtraLink(id, csrfToken) {
  return linkAnswer(await post('/api/trip/extra-link/show', { id }, csrfToken));
}

/** The link and its code stop working at once. */
export async function revokeExtraLink(id, csrfToken) {
  const data = await post('/api/trip/extra-link/revoke', { id }, csrfToken);
  return { revoked: data.revoked === true };
}

/** One attachment of a slip (2026-12-30), or null. */
export function normalizeSlipFile(value) {
  if (!value || typeof value !== 'object' || !Number.isInteger(value.id) || !text(value.name) || !text(value.mime)) return null;
  return {
    id: value.id,
    name: value.name,
    mime: value.mime,
    size: count(value.size),
    by: text(value.by),
    at: text(value.at)
  };
}

/**
 * A saved outside driver (2026-12-30), or null.
 * `accountNumber` only when one driver was opened.
 */
export function normalizeExtraDriver(value) {
  if (!value || typeof value !== 'object' || !Number.isInteger(value.id) || !text(value.name) || !text(value.bank)) return null;
  return {
    id: value.id,
    name: value.name,
    plate: text(value.plate),
    phone: text(value.phone),
    bank: value.bank,
    branchCode: text(value.branchCode),
    accountName: text(value.accountName),
    accountLast4: text(value.accountLast4),
    accountNumber: text(value.accountNumber),
    hasBankBook: value.hasBankBook === true,
    lastCompany: text(value.lastCompany),
    lastDate: text(value.lastDate)
  };
}

/** The payment slip with its bank account. */
function slipAnswer(data) {
  const mark = normalizeSlipMark(data.slip);
  const slip = mark && {
    company: text(data.slip.company),
    date: text(data.slip.date),
    busNo: text(data.slip.busNo),
    bank: text(data.slip.bank),
    branchCode: text(data.slip.branchCode),
    accountNumber: text(data.slip.accountNumber),
    accountName: text(data.slip.accountName),
    phone: text(data.slip.phone),
    files: Array.isArray(data.slip.files)
      ? data.slip.files.map(normalizeSlipFile).filter(Boolean)
      : [],
    // the outside driver's end-of-day signature (2026-12-30) · null = not signed
    signature: signatureOf(data.slip.signature),
    ...mark
  };
  if (!slip || !slip.bank || !slip.accountNumber || !slip.accountName) {
    throw new Error('Extra link service returned an invalid slip.');
  }
  return slip;
}

/** The slip OP made for one extra vehicle's day. */
export async function showExtraSlip({ company, date, busNo }, csrfToken) {
  return slipAnswer(await post('/api/trip/extra-slip/show', { company, date, busNo }, csrfToken));
}

/**
 * Make the slip, or change the one made before (one per vehicle per day). KPN DRIVER remembers the
 * driver at the same time (driverId = the saved driver OP picked) → { slip, driver }.
 */
export async function saveExtraSlip({
  company, date, busNo, bank, branchCode, accountNumber, accountName, phone, driverId, useBankBook
}, csrfToken) {
  const data = await post('/api/trip/extra-slip', {
    company,
    date,
    busNo,
    bank,
    branchCode: cleanOptional(String(branchCode || '').replace(/[\s-]+/g, ''), 10),
    accountNumber: String(accountNumber).replace(/[\s-]+/g, ''),
    accountName: accountName.trim(),
    phone: cleanOptional(String(phone || '').replace(/[\s-]+/g, ''), 20),
    driverId: Number.isInteger(driverId) ? driverId : null,
    useBankBook: useBankBook === true
  }, csrfToken);
  return { slip: slipAnswer(data), driver: normalizeExtraDriver(data.driver) };
}

// ===== attachments and saved drivers (2026-12-30) =====

/** A picture or PDF, at most 5 MB (the Backend checks the bytes again). */
export const SLIP_FILE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
export const SLIP_FILE_MAX_BYTES = 5 * 1024 * 1024;
export const SLIP_MAX_FILES = 5;

/**
 * Attach one file to the slip of a vehicle's day;
 * bankBookFor = a saved driver's id → also their bank book page.
 */
export async function uploadSlipFile({
  company, date, busNo, file, bankBookFor
}, csrfToken) {
  if (typeof csrfToken !== 'string' || !CSRF_TOKEN_PATTERN.test(csrfToken)) {
    throw new Error('A verified account session is required for this action.');
  }
  const payload = new FormData();
  payload.append('company', company);
  payload.append('date', date);
  payload.append('busNo', busNo);
  if (Number.isInteger(bankBookFor)) payload.append('bankBookFor', String(bankBookFor));
  payload.append('file', file);
  const response = await client.post('/api/trip/extra-slip/file', payload, {
    withCredentials: true,
    headers: { [AUTH_CSRF_HEADER]: csrfToken, 'Content-Type': 'multipart/form-data' }
  });
  const attached = normalizeSlipFile(readEnvelope(response).file);
  if (!attached) throw new Error('Extra link service returned an invalid file.');
  return attached;
}

/** A 5-minute link that opens the file from KPN DRIVER. */
function fileLink(data) {
  const file = data.file || {};
  if (typeof file.url !== 'string' || !/^https:\/\//.test(file.url)) {
    throw new Error('Extra link service returned an invalid file link.');
  }
  return { name: text(file.name), mime: text(file.mime), url: file.url };
}

export async function openSlipFile({
  company, date, busNo, id
}, csrfToken) {
  return fileLink(await post('/api/trip/extra-slip/file/show', {
    company, date, busNo, id
  }, csrfToken));
}

export async function deleteSlipFile({
  company, date, busNo, id
}, csrfToken) {
  const data = await post('/api/trip/extra-slip/file/delete', {
    company, date, busNo, id
  }, csrfToken);
  return data.deleted === true;
}

/** Saved drivers, newest first (account: last 4 digits only); q = name, plate or phone. */
export async function fetchExtraDrivers(q) {
  const query = typeof q === 'string' ? q.trim().slice(0, 100) : '';
  const response = await client.get('/api/trip/extra-drivers', {
    withCredentials: true,
    params: query ? { q: query } : {}
  });
  const data = readEnvelope(response);
  return Array.isArray(data.drivers) ? data.drivers.map(normalizeExtraDriver).filter(Boolean) : [];
}

/** One saved driver with the whole account number, to fill the slip. */
export async function showExtraDriver(id, csrfToken) {
  const driver = normalizeExtraDriver((await post('/api/trip/extra-drivers/show', { id }, csrfToken)).driver);
  if (!driver) throw new Error('Extra link service returned an invalid driver.');
  return driver;
}

/** The saved driver whose name / plate is on the vehicle's link, or null. */
export async function matchExtraDriver({ company, date, busNo }, csrfToken) {
  return normalizeExtraDriver((await post('/api/trip/extra-drivers/match', { company, date, busNo }, csrfToken)).driver);
}

export async function openBankBook(id, csrfToken) {
  return fileLink(await post('/api/trip/extra-drivers/bank-book', { id }, csrfToken));
}

export async function deleteExtraDriver(id, csrfToken) {
  return (await post('/api/trip/extra-drivers/delete', { id }, csrfToken)).deleted === true;
}

/** The message OP copies into LINE / SMS for the driver. */
export function driverMessage({
  link, code, url
}, thaiDateText) {
  const who = link.driverName ? `คุณ${link.driverName} ` : '';
  return [
    `${who}งานรถเสริม ${link.company || ''} วันที่ ${thaiDateText}`.trim(),
    `เปิดลิงก์: ${url}`,
    `รหัส ${code.length} หลัก: ${code}`,
    'วิ่งเสร็จแต่ละรอบ กด "ยืนยันวิ่งแล้ว" ในลิงก์ทุกครั้ง'
  ].join('\n');
}

/** The Backend error code of a failed call, or null (network error, invalid answer). */
export function extraLinkErrorCode(error) {
  const code = error && error.response && error.response.data
    && error.response.data.data && error.response.data.data.code;
  return typeof code === 'string' ? code : null;
}
