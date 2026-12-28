import createSafetyApiClient from 'src/utils/safetyApiClient';
import { extraLabel, extraNoOf } from 'src/utils/extraVehicle';

/**
 * "สรุปเที่ยววิ่ง" (OPERATION CONTROL): the Backend forwards this call to KPN DRIVER
 * with its own server-side token. The browser never sees that token, phones, LINE ids
 * or GPS points.
 */
const client = createSafetyApiClient({ withCredentials: true });
const COMPANY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._&()-]{0,99}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = ['confirmed', 'missed', 'pending', 'unlocked', 'cut'];

const text = (value) => (typeof value === 'string' && value !== '' ? value : null);
// "shift" = shift days (default, 2026-12-18), "date" = calendar days
const mode = (value) => (value === 'date' ? 'date' : 'shift');

function person(value) {
  if (!value || typeof value !== 'object') return null;
  const name = text(value.name);
  const employeeCode = text(value.employeeCode);
  return name === null && employeeCode === null ? null : { name, employeeCode };
}

function action(value) {
  if (!value || typeof value !== 'object') return null;
  return { by: text(value.by), reason: text(value.reason) };
}

/**
 * One round of GET /api/trip/summary, keeping only the fields the tables use.
 * null = an unusable row.
 * by = "shift" (2026-12-18): `date` becomes the shift day the round counts on (an out round
 * before 12:00 → the day before), `calendarDate` keeps the round's own day; "date": both the same.
 */
export function normalizeSummaryTrip(row, by = 'date') {
  const source = row && typeof row === 'object' ? row : {};
  const calendarDate = text(source.date);
  const shiftDate = text(source.shiftDate);
  const date = by === 'shift' && shiftDate && DATE_PATTERN.test(shiftDate)
    ? shiftDate : calendarDate;
  const busNo = text(source.busNo);
  const roundTime = text(source.roundTime);
  if (!date || !DATE_PATTERN.test(date) || !busNo || !roundTime
    || (source.direction !== 'in' && source.direction !== 'out')
    || !STATUSES.includes(source.status)) {
    return null;
  }
  const extra = source.extraVehicle === true;
  return {
    date,
    calendarDate,
    // each extra vehicle (รถเสริม) counts in its own column, "รถเสริม 1", "รถเสริม 2" (2026-12-25);
    // extraBusNo keeps the bus number or plate OP typed
    busNo: extra ? extraLabel(extraNoOf(source.extraNo)) : busNo,
    extraBusNo: extra ? busNo : null,
    roundTime,
    direction: source.direction,
    route: text(source.route),
    status: source.status,
    driver: person(source.driver),
    confirmedBy: person(source.confirmedBy),
    confirmedAtThai: text(source.confirmedAtThai),
    opConfirm: action(source.opConfirm),
    cut: action(source.cut)
  };
}

function normalizeVehicle(row) {
  const busNo = row && typeof row === 'object' ? text(row.busNo) : null;
  // an extra vehicle gets its column from its rounds, none on a period without one
  if (!busNo || row.extraVehicle === true) return null;
  return {
    busNo,
    plate: text(row.plate),
    plateProvince: text(row.plateProvince),
    driver: person(row.driver)
  };
}

/**
 * A factory's rounds over a period (at most 31 days) + every vehicle of the factory
 * (vehicles null = the list is unavailable right now).
 */
export async function fetchTripSummary({
  company, from, to, by = 'shift'
}) {
  if (typeof company !== 'string' || !COMPANY_PATTERN.test(company)) {
    throw new Error('Please choose a factory.');
  }
  const isDate = (value) => typeof value === 'string' && DATE_PATTERN.test(value);
  if (!isDate(from) || !isDate(to)) {
    throw new Error('Please choose a period.');
  }
  const response = await client.get('/api/trip/summary', {
    withCredentials: true,
    params: {
      company, from, to, by: mode(by)
    }
  });
  const envelope = response && response.data;
  const data = envelope && envelope.status === 'success' ? envelope.data : null;
  if (!data || typeof data !== 'object' || !Array.isArray(data.trips)) {
    throw new Error('Trip summary returned an invalid response.');
  }
  return {
    company: data.company,
    from: data.from,
    to: data.to,
    today: typeof data.today === 'string' && DATE_PATTERN.test(data.today) ? data.today : null,
    vehicles: Array.isArray(data.vehicles)
      ? data.vehicles.map(normalizeVehicle).filter(Boolean)
      : null,
    by: mode(by),
    // a shift day keeps only its own rounds (an older Backend answers calendar days)
    trips: data.trips.map((row) => normalizeSummaryTrip(row, mode(by)))
      .filter((trip) => trip && trip.date >= from && trip.date <= to)
  };
}
