import createSafetyApiClient from 'src/utils/safetyApiClient';
import { AUTH_CSRF_HEADER } from 'src/config';
import { extraLinkOf, extraNoOf } from 'src/utils/extraVehicle';
import { signatureFields, signatureOf } from 'src/utils/tripSignature';

/**
 * "จัดการเที่ยววิ่ง" (OPERATION CONTROL): the Backend forwards these calls to KPN DRIVER
 * with its own server-side token. The browser never sees that token, phones or LINE ids;
 * of GPS only the two points of a scan (the phone and the vehicle at that moment, 2026-12-16).
 */
const client = createSafetyApiClient({ withCredentials: true });
const CSRF_TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const COMPANY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._&()-]{0,99}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = ['confirmed', 'missed', 'pending', 'unlocked', 'cut'];
// scan warnings from KPN DRIVER (2026-12-15): warn only, the trip still counts
const FLAGS = ['away', 'no_phone_location', 'shared_code'];
/**
 * How rounds are put on days (2026-12-18): "shift" = the shift day (an out round before 12:00
 * belongs to the day before: the night shift that came in at 20:00), "date" = the calendar day.
 */
export const COUNT_MODES = ['shift', 'date'];
export const countMode = (value) => (COUNT_MODES.includes(value) ? value : 'shift');

function readEnvelope(response) {
  const envelope = response && response.data;
  if (!envelope || envelope.status !== 'success' || !envelope.data
    || typeof envelope.data !== 'object') {
    throw new Error('Trip service returned an invalid response.');
  }
  return envelope.data;
}

const text = (value) => (typeof value === 'string' && value !== '' ? value : null);

/** { lat, lng } when both are real coordinates, else null. */
function point(value) {
  if (!value || typeof value !== 'object') return null;
  const { lat, lng } = value;
  return Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180
    ? { lat, lng } : null;
}

/** Where a round was scanned: the phone, and the vehicle's GPS at that moment (2026-12-16). */
function scanLocation(location) {
  if (!location || typeof location !== 'object') return null;
  const phone = point(location.phone);
  const vehicle = point(location.vehicle);
  return {
    phone: phone && {
      ...phone,
      accuracyM: Number.isInteger(location.phone.accuracyM) ? location.phone.accuracyM : null
    },
    vehicle: vehicle && { ...vehicle, at: text(location.vehicle.at) },
    status: text(location.status),
    distanceM: Number.isInteger(location.distanceM) ? location.distanceM : null,
    nearMeters: Number.isInteger(location.nearMeters) ? location.nearMeters : null
  };
}

function person(value) {
  if (!value || typeof value !== 'object') return null;
  return { name: text(value.name), employeeCode: text(value.employeeCode) };
}

/** { at, by, reason } of an OP confirmation or cut (2026-12-14), or null. */
function opAction(value) {
  if (!value || typeof value !== 'object') return null;
  return { at: text(value.at), by: text(value.by), reason: text(value.reason) };
}

/** An OP confirmation + OP's own signature kept with the round (2026-12-30; null before that). */
function opConfirmOf(value) {
  const action = opAction(value);
  return action && { ...action, signature: signatureOf(value.signature) };
}

/** One row of GET /api/trip/read, keeping only the fields the page shows. */
export function normalizeTrip(row) {
  const source = row && typeof row === 'object' ? row : {};
  const unlock = source.unlock && typeof source.unlock === 'object' ? source.unlock : null;
  return {
    date: text(source.date),
    // the shift day KPN DRIVER puts the round on (2026-12-18); null from an older KPN DRIVER
    shiftDate: DATE_PATTERN.test(source.shiftDate || '') ? source.shiftDate : null,
    busNo: text(source.busNo),
    roundTime: text(source.roundTime),
    direction: source.direction === 'out' ? 'out' : 'in',
    route: text(source.route),
    passengerCount: Number.isInteger(source.passengerCount) ? source.passengerCount : null,
    out: text(source.out),
    arrive: text(source.arrive),
    from: text(source.from),
    to: text(source.to),
    removedFromPlan: source.removedFromPlan === true,
    driver: person(source.driver),
    status: STATUSES.includes(source.status) ? source.status : 'pending',
    scanUntil: text(source.scanUntil),
    confirmedAt: text(source.confirmedAt),
    confirmedAtThai: text(source.confirmedAtThai),
    confirmedBy: person(source.confirmedBy),
    location: scanLocation(source.location),
    unlock: unlock === null ? null : {
      at: text(unlock.at),
      by: text(unlock.by),
      until: text(unlock.until),
      reason: text(unlock.reason),
      active: unlock.active === true
    },
    flags: Array.isArray(source.flags) ? FLAGS.filter((flag) => source.flags.includes(flag)) : [],
    opConfirm: opConfirmOf(source.opConfirm),
    cut: opAction(source.cut),
    // an extra vehicle (รถเสริม, 2026-12-22): its column reads "รถเสริม 2" (extraNo);
    // extraLink = the link's driver name / plate
    extraVehicle: source.extraVehicle === true,
    extraNo: extraNoOf(source.extraNo),
    extraLink: extraLinkOf(source.extraLink),
    canUnlock: source.canUnlock === true,
    canConfirm: source.canConfirm === true,
    canCut: source.canCut === true
  };
}

export async function fetchTripCompanies() {
  const response = await client.get('/api/trip/companies', { withCredentials: true });
  const data = readEnvelope(response);
  if (!Array.isArray(data.companies)) {
    throw new Error('Trip service returned an invalid factory list.');
  }
  return data.companies.filter((company) => typeof company === 'string' && COMPANY_PATTERN.test(company));
}

/**
 * The rounds of one day. by = "shift" (default): the day's rounds plus the next morning's out
 * rounds before 12:00, whose date stays the calendar day (actions need it); "date": calendar day.
 */
export async function fetchTrips({ company, date, by = 'shift' }) {
  if (typeof company !== 'string' || !COMPANY_PATTERN.test(company)) {
    throw new Error('Please choose a factory.');
  }
  if (typeof date !== 'string' || !DATE_PATTERN.test(date)) {
    throw new Error('Please choose a date.');
  }
  const response = await client.get('/api/trip/read', {
    withCredentials: true,
    params: { company, date, by: countMode(by) }
  });
  const data = readEnvelope(response);
  if (!Array.isArray(data.trips)) {
    throw new Error('Trip service returned an invalid trip list.');
  }
  return {
    company: data.company,
    date: data.date,
    by: COUNT_MODES.includes(data.by) ? data.by : countMode(by),
    today: typeof data.today === 'string' && DATE_PATTERN.test(data.today) ? data.today : null,
    trips: data.trips.map(normalizeTrip)
  };
}

/**
 * Let the driver scan a missed round again (24 hours). OP never confirms the round.
 * Who unlocked is taken by the Backend from the signed-in session, never sent from here.
 */
export async function unlockTrip({
  company, date, busNo, roundTime, direction, reason
}, csrfToken) {
  if (typeof csrfToken !== 'string' || !CSRF_TOKEN_PATTERN.test(csrfToken)) {
    throw new Error('A verified account session is required for this action.');
  }
  const cleanReason = typeof reason === 'string' ? reason.trim() : '';
  if (cleanReason.length > 255) {
    throw new Error('Reason is too long.');
  }
  const response = await client.post('/api/trip/unlock', {
    company,
    date,
    busNo,
    roundTime,
    direction,
    reason: cleanReason === '' ? null : cleanReason
  }, {
    withCredentials: true,
    headers: {
      'Content-Type': 'application/json',
      [AUTH_CSRF_HEADER]: csrfToken
    }
  });
  const data = readEnvelope(response);
  return {
    duplicate: data.duplicate === true,
    until: text(data.until),
    driver: person(data.driver)
  };
}

/** POST a confirm / cut with the CSRF header; the reason is required (2026-12-14). */
async function postAction(path, {
  company, date, busNo, roundTime, direction, reason
}, csrfToken, extra = {}) {
  if (typeof csrfToken !== 'string' || !CSRF_TOKEN_PATTERN.test(csrfToken)) {
    throw new Error('A verified account session is required for this action.');
  }
  const cleanReason = typeof reason === 'string' ? reason.trim() : '';
  if (cleanReason === '') {
    throw new Error('Reason is required.');
  }
  if (cleanReason.length > 255) {
    throw new Error('Reason is too long.');
  }
  const response = await client.post(path, {
    company,
    date,
    busNo,
    roundTime,
    direction,
    reason: cleanReason,
    ...extra
  }, {
    withCredentials: true,
    headers: {
      'Content-Type': 'application/json',
      [AUTH_CSRF_HEADER]: csrfToken
    }
  });
  return readEnvelope(response);
}

/**
 * OP confirms a round for the driver (e.g. the phone broke). KPN DRIVER counts it for whoever held
 * the vehicle at the round's time. Who confirmed is taken by the Backend from the session.
 * OP signs with their own signature (round.signature = { image, name }, 2026-12-30).
 */
export async function confirmTripForDriver(round, csrfToken) {
  const fields = signatureFields(round && round.signature);
  const data = await postAction('/api/trip/confirm', round, csrfToken, fields);
  return { opConfirm: opConfirmOf(data.opConfirm), driver: person(data.driver) };
}

/** OP cuts a round: it ran, but is not counted. It can't be undone. */
export async function cutTrip(round, csrfToken) {
  const data = await postAction('/api/trip/cut', round, csrfToken);
  return { cut: opAction(data.cut) };
}

/** The Backend error code of a failed call, or null (network error, invalid answer). */
export function tripErrorCode(error) {
  const code = error && error.response && error.response.data
    && error.response.data.data && error.response.data.data.code;
  return typeof code === 'string' ? code : null;
}
