import createSafetyApiClient from 'src/utils/safetyApiClient';

/**
 * "รายงานตรวจรถประจำวัน": the drivers' daily vehicle checks from KPN DRIVER (Driver Support),
 * read through the Backend (it holds the token). The list carries only the failed items.
 */
const client = createSafetyApiClient({ withCredentials: true });
const COMPANY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._&()-]{0,99}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function readEnvelope(response) {
  const envelope = response && response.data;
  if (!envelope || envelope.status !== 'success' || !envelope.data
    || typeof envelope.data !== 'object') {
    throw new Error('Daily check service returned an invalid response.');
  }
  return envelope.data;
}

const text = (value) => (typeof value === 'string' && value !== '' ? value : null);
const integer = (value) => (Number.isInteger(value) ? value : null);

function items(list, withPassed) {
  return (Array.isArray(list) ? list : [])
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      no: integer(item.no),
      name: text(item.name),
      note: text(item.note),
      ...(withPassed ? { passed: item.passed === true } : {})
    }));
}

export function normalizeDailyCheck(row) {
  const source = row && typeof row === 'object' ? row : {};
  const driver = source.driver && typeof source.driver === 'object' ? source.driver : {};
  const result = {
    id: integer(source.id),
    busNo: text(source.busNo),
    plate: text(source.plate),
    date: text(source.date),
    submittedAt: text(source.submittedAt),
    submittedAtThai: text(source.submittedAtThai),
    driver: { name: text(driver.name), employeeCode: text(driver.employeeCode) },
    formVersion: text(source.formVersion),
    odometer: integer(source.odometer),
    vehicleType: text(source.vehicleType),
    licenseType: text(source.licenseType),
    passed: source.passed === true,
    itemCount: integer(source.itemCount),
    failedItems: items(source.failedItems, false),
    addition: text(source.addition)
  };
  if (Array.isArray(source.items)) result.items = items(source.items, true);
  return result;
}

export async function fetchDailyCheckCompanies() {
  const data = readEnvelope(await client.get('/api/vehicle-inspection/daily-checks/companies'));
  if (!Array.isArray(data.companies)) {
    throw new Error('Daily check service returned an invalid factory list.');
  }
  return data.companies.filter((company) => typeof company === 'string' && COMPANY_PATTERN.test(company));
}

export async function fetchDailyChecks({ company, date }) {
  if (typeof company !== 'string' || !COMPANY_PATTERN.test(company)) {
    throw new Error('Please choose a factory.');
  }
  if (typeof date !== 'string' || !DATE_PATTERN.test(date)) {
    throw new Error('Please choose a date.');
  }
  const data = readEnvelope(await client.get('/api/vehicle-inspection/daily-checks', { params: { company, date } }));
  if (!Array.isArray(data.inspections)) {
    throw new Error('Daily check service returned an invalid list.');
  }
  return data.inspections.map(normalizeDailyCheck);
}

export async function fetchDailyCheck(id) {
  if (!Number.isInteger(id) || id < 1) throw new Error('Invalid inspection.');
  const data = readEnvelope(await client.get('/api/vehicle-inspection/daily-check', { params: { id } }));
  if (!data.inspection || typeof data.inspection !== 'object') {
    throw new Error('Daily check service returned an invalid inspection.');
  }
  return normalizeDailyCheck(data.inspection);
}

/** The Backend error code of a failed call, or null (network error, invalid answer). */
export function dailyCheckErrorCode(error) {
  const code = error && error.response && error.response.data
    && error.response.data.data && error.response.data.data.code;
  return typeof code === 'string' ? code : null;
}
