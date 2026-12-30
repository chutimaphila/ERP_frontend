import createSafetyApiClient from 'src/utils/safetyApiClient';
import { AUTH_CSRF_HEADER } from 'src/config';
import { signatureFields, signatureOf } from 'src/utils/tripSignature';

/**
 * "ยืนยันรอบบิล" on "สรุปเที่ยววิ่ง" (2026-12-24): one billing cycle of a factory, person by
 * person, and confirming many rounds for a driver at once. The Backend forwards the calls to
 * KPN DRIVER with its own server-side token.
 */
const client = createSafetyApiClient({ withCredentials: true });
const CSRF_TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const COMPANY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._&()-]{0,99}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const CYCLE_STATES = ['running', 'open', 'closed'];
const STATUSES = ['confirmed', 'missed', 'pending', 'unlocked', 'cut'];
/** Rounds per request: the Backend takes 100, half of it keeps each request short. */
export const ROUNDS_PER_REQUEST = 50;

const text = (value) => (typeof value === 'string' && value !== '' ? value : null);
const count = (value) => (Number.isInteger(value) && value >= 0 ? value : 0);
const isDate = (value) => typeof value === 'string' && DATE_PATTERN.test(value);

function cycleOf(value) {
  if (!value || !isDate(value.start) || !isDate(value.end) || !isDate(value.until)
    || !CYCLE_STATES.includes(value.state)) {
    return null;
  }
  return {
    start: value.start,
    end: value.end,
    until: value.until,
    state: value.state,
    editable: value.editable === true
  };
}

function tripOf(row) {
  if (!row || !isDate(row.date) || !text(row.busNo) || !text(row.roundTime)
    || (row.direction !== 'in' && row.direction !== 'out') || !STATUSES.includes(row.status)) {
    return null;
  }
  return {
    date: row.date,
    // the day it is billed on: an out round before 12:00 belongs to the day before
    shiftDate: isDate(row.shiftDate) ? row.shiftDate : row.date,
    busNo: row.busNo,
    roundTime: row.roundTime,
    direction: row.direction,
    route: text(row.route),
    status: row.status,
    by: row.by === 'op' || row.by === 'driver' ? row.by : null
  };
}

function driverOf(row) {
  if (!row || !text(row.state)) return null;
  const confirmed = row.confirmed && typeof row.confirmed === 'object' ? row.confirmed : null;
  return {
    name: text(row.name),
    employeeCode: text(row.employeeCode),
    busNos: Array.isArray(row.busNos) ? row.busNos.filter(text) : [],
    received: count(row.received),
    counted: count(row.counted),
    unconfirmed: count(row.unconfirmed),
    state: row.state,
    // the driver's finger signature on the cycle (2026-12-30), null before that
    confirmed: confirmed && {
      count: count(confirmed.count),
      at: text(confirmed.at),
      signature: signatureOf(confirmed.signature)
    },
    appCount: Number.isInteger(row.appCount) ? row.appCount : null,
    confirmsAt: text(row.confirmsAt),
    trips: Array.isArray(row.trips) ? row.trips.map(tripOf).filter(Boolean) : []
  };
}

function readEnvelope(response) {
  const envelope = response && response.data;
  const data = envelope && envelope.status === 'success' ? envelope.data : null;
  if (!data || typeof data !== 'object') {
    throw new Error('Trip billing returned an invalid response.');
  }
  return data;
}

/** start = the first day of one of the cycles; null = the cycle KPN DRIVER picks. */
export async function fetchTripBilling({ company, start = null }) {
  if (typeof company !== 'string' || !COMPANY_PATTERN.test(company)) {
    throw new Error('Please choose a factory.');
  }
  const response = await client.get('/api/trip/billing', {
    withCredentials: true,
    params: isDate(start) ? { company, start } : { company }
  });
  const data = readEnvelope(response);
  const cycle = cycleOf(data.cycle);
  if (!cycle || !Array.isArray(data.cycles) || !Array.isArray(data.drivers)) {
    throw new Error('Trip billing returned an invalid response.');
  }
  return {
    company: data.company,
    source: data.source === 'factory' ? 'factory' : 'calendar',
    available: data.available === true,
    cycles: data.cycles.map(cycleOf).filter(Boolean),
    cycle,
    drivers: data.drivers.map(driverOf).filter(Boolean),
    extra: {
      received: count(data.extra && data.extra.received),
      counted: count(data.extra && data.extra.counted)
    }
  };
}

/**
 * OP confirms rounds for their driver, one reason for all of them. Answers how many were confirmed
 * and the ones that were not ({ date, busNo, roundTime, direction, code }). When a later request
 * fails, the rounds already confirmed stay confirmed: the error carries `confirmed`.
 */
export async function confirmTripsForDriver({
  company, reason, rounds, signature
}, csrfToken) {
  if (typeof csrfToken !== 'string' || !CSRF_TOKEN_PATTERN.test(csrfToken)) {
    throw new Error('A verified account session is required for this action.');
  }
  const cleanReason = typeof reason === 'string' ? reason.trim() : '';
  if (cleanReason === '') throw new Error('Reason is required.');
  if (cleanReason.length > 255) throw new Error('Reason is too long.');
  if (!Array.isArray(rounds) || rounds.length === 0) throw new Error('Choose at least one round.');
  // OP signs with their own signature, one copy for every round (2026-12-30)
  const fields = signatureFields(signature);

  const result = { confirmed: 0, failed: [] };
  for (let from = 0; from < rounds.length; from += ROUNDS_PER_REQUEST) {
    try {
      // one request after the other, so KPN DRIVER is never hit by all of them at once
      // eslint-disable-next-line no-await-in-loop
      const response = await client.post('/api/trip/confirm-many', {
        company,
        reason: cleanReason,
        ...fields,
        rounds: rounds.slice(from, from + ROUNDS_PER_REQUEST).map((round) => ({
          date: round.date,
          busNo: round.busNo,
          roundTime: round.roundTime,
          direction: round.direction
        }))
      }, {
        withCredentials: true,
        headers: { 'Content-Type': 'application/json', [AUTH_CSRF_HEADER]: csrfToken }
      });
      const data = readEnvelope(response);
      result.confirmed += count(data.confirmed);
      result.failed = result.failed.concat(Array.isArray(data.failed) ? data.failed : []);
    } catch (error) {
      error.confirmed = result.confirmed;
      throw error;
    }
  }
  return result;
}
