import { AUTH_CSRF_HEADER } from 'src/config';
import createSafetyApiClient from 'src/utils/safetyApiClient';
import { tripErrorCode } from 'src/services/tripService';
import { normalizeSummaryTrip } from 'src/services/tripSummaryService';

/** "ตารางเทียบจำนวนเที่ยว": counts per route and day (docs/trip-compare-api.md in the Backend). */
const client = createSafetyApiClient({ withCredentials: true });

const ERROR_MESSAGES = {
  PERMISSION_DENIED: 'บัญชีนี้ไม่มีสิทธิ์ดูโรงงานนี้',
  INVALID_REQUEST: 'โรงงานหรือช่วงวันที่ไม่ถูกต้อง กรุณาเลือกใหม่',
  TRIP_DAY_ALREADY_SENT: 'มีวันที่ถูกส่งไปแล้ว กรุณากดโหลดใหม่',
  TRIP_DAY_STILL_OPEN: 'มีวันที่ยังส่งไม่ได้ เพราะวันนั้นยังไม่จบหรือยังมีรอบรอสแกน กรุณากดโหลดใหม่',
  TRIP_NUMBERS_CHANGED: 'ยอดในระบบเปลี่ยนไปจากที่เห็นบนหน้าจอ จึงยังไม่ได้ส่ง กรุณากดโหลดใหม่แล้วตรวจอีกครั้ง',
  TRIP_COUNT_MODE_FIXED: 'รอบบิลนี้ส่งยอดด้วยวิธีนับอีกแบบไปแล้ว กรุณากดโหลดใหม่',
  TRIP_BILLING_CYCLE_UNKNOWN: 'ยังอ่านรอบบิลของโรงงานนี้ไม่ได้ จึงยังไม่ได้ส่ง กรุณาลองใหม่ภายหลัง'
};

export const tripCompareErrorMessage = (error) => (
  ERROR_MESSAGES[tripErrorCode(error)] || 'ดึงข้อมูลไม่ได้ กรุณาลองใหม่อีกครั้ง ถ้ายังไม่ได้ให้แจ้งผู้ดูแลระบบ'
);

async function read(path, params, field) {
  const response = await client.get(path, { params });
  const envelope = response && response.data;
  const data = envelope && envelope.status === 'success' ? envelope.data : null;
  if (!data || !Array.isArray(data[field])) {
    throw new Error('Trip comparison returned an invalid response.');
  }
  return data;
}

/** The factories this user may compare; sentOnly = those with totals sent to Account. */
export const fetchCompareCompanies = async (sentOnly = false) => (
  (await read('/api/trip/compare/companies', sentOnly ? { sent: 1 } : {}, 'companies')).companies
);

/** The factory's billing cycles, as on "ตารางเที่ยววิ่ง"; cycle = the one it opens with. */
export const fetchCompareCycles = async (company) => {
  const { cycles, cycle, available } = await read('/api/trip/compare/cycles', { company }, 'cycles');
  if (!cycle || !cycle.start || !cycle.end) throw new Error('Trip comparison returned an invalid response.');
  return { cycles, cycle, available: available === true };
};

export const fetchTripCompare = async ({
  company, from, to, by, sentOnly = false
}) => {
  const data = await read('/api/trip/compare', {
    company, from, to, by, ...(sentOnly && { sent: 1 })
  }, 'routes');
  return {
    ...data,
    vehicles: data.vehicles || [],
    // trip = the round's own fields, null when its vehicle can't be read
    rounds: (data.rounds || []).map((round) => ({
      route: round.route,
      day: round.day,
      planned: round.planned === true,
      ran: round.ran === true,
      trip: normalizeSummaryTrip(round, data.by || by)
    }))
  };
};

/**
 * Sends days to Account, which locks them. days = [{ day, version }] as read: the Backend refuses
 * when a number changed since.
 */
export const submitTripCompare = async ({ company, by, days }, csrfToken) => {
  if (!csrfToken) throw new Error('A verified account session is required for this action.');
  await client.post('/api/trip/compare/submit', {
    company, by, days
  }, { headers: { 'Content-Type': 'application/json', [AUTH_CSRF_HEADER]: csrfToken } });
};
