import createSafetyApiClient from 'src/utils/safetyApiClient';
import { tripErrorCode } from 'src/services/tripService';
import { normalizeSummaryTrip } from 'src/services/tripSummaryService';

/** "ตารางเทียบจำนวนเที่ยว": counts per route and day (docs/trip-compare-api.md in the Backend). */
const client = createSafetyApiClient({ withCredentials: true });

const ERROR_MESSAGES = {
  PERMISSION_DENIED: 'บัญชีนี้ไม่มีสิทธิ์ดูโรงงานนี้',
  INVALID_REQUEST: 'โรงงานหรือช่วงวันที่ไม่ถูกต้อง กรุณาเลือกใหม่'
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

/** The factories this user may compare. */
export const fetchCompareCompanies = async () => (
  (await read('/api/trip/compare/companies', {}, 'companies')).companies
);

export const fetchTripCompare = async ({
  company, from, to, by
}) => {
  const data = await read('/api/trip/compare', {
    company, from, to, by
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
      trip: normalizeSummaryTrip(round, by)
    }))
  };
};
