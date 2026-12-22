import { evaluateExpiryDate } from 'src/utils/expiryDate';

export function buildCustomerOptions(drivers = []) {
  const byCode = new Map();
  drivers.forEach((driver) => {
    const code = driver.M_CUSTOMER;
    if (!code || code === '-') return;
    if (!byCode.has(code)) {
      const fullName = driver.CUSTOMER_FULL_NAME || '';
      const shortName = driver.CUSTOMER_SHORT_NAME || '';
      byCode.set(code, {
        code,
        fullName,
        shortName,
        label: shortName || fullName || code,
        // Short name first, then the full name when it adds something.
        text: [shortName, fullName].filter((name, index, names) => name && names.indexOf(name) === index).join(' · ') || code
      });
    }
  });

  const options = Array.from(byCode.values()).sort((left, right) => {
    if (left.code === 'CL033') return 1;
    if (right.code === 'CL033') return -1;
    return left.label.localeCompare(right.label, undefined, { sensitivity: 'base' });
  });
  const labelCounts = options.reduce((counts, customer) => ({
    ...counts,
    [customer.text]: (counts[customer.text] || 0) + 1
  }), {});

  return options.map((customer) => ({
    ...customer,
    displayLabel: labelCounts[customer.text] > 1
      ? `${customer.text} (${customer.code})`
      : customer.text
  }));
}

export function filterCustomerOptions(customers = [], query = '') {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  if (!normalizedQuery) return customers;
  return customers.filter((customer) => [
    customer.fullName,
    customer.shortName,
    customer.code
  ].some((value) => String(value || '').toLowerCase().includes(normalizedQuery)));
}

export function matchesDriverKeyword(driver, query) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  if (!normalizedQuery) return true;
  const vehicleTerms = (Array.isArray(driver.vehicles) ? driver.vehicles : [])
    .reduce((terms, vehicle) => terms.concat([
      vehicle.VH_CODE,
      vehicle.VH_REGIS_PLATE,
      vehicle.VH_REGIS_PROVINCE
    ]), []);
  const searchableText = [
    driver.EMPLOYEE_CODE,
    driver.FULL_NAME,
    driver.DRIVER_LC_NO,
    driver.CUSTOMER_FULL_NAME,
    driver.CUSTOMER_SHORT_NAME,
    driver.M_CUSTOMER,
    ...vehicleTerms
  ].filter(Boolean).join(' ').toLowerCase();
  return searchableText.includes(normalizedQuery);
}

export function isCompleteDriverDataset(result, drivers) {
  const rawTotal = result && result.pagination && result.pagination.total;
  if (rawTotal == null || rawTotal === '') return false;
  const total = Number(rawTotal);
  return Number.isFinite(total) && total >= 0 && total <= drivers.length;
}

export function getDriverVehicleSortKey(driver = {}) {
  const values = (Array.isArray(driver.vehicles) ? driver.vehicles : [])
    .map((vehicle) => vehicle && vehicle.VH_CODE)
    .filter((value) => value != null && String(value).trim() !== '')
    .map((value) => String(value).trim())
    .sort((left, right) => left.localeCompare(right, undefined, {
      numeric: true,
      sensitivity: 'base'
    }));
  return values[0] || '';
}

export function sortDriversByVehicleNumber(drivers = [], direction = 'asc') {
  if (direction !== 'asc' && direction !== 'desc') return drivers.slice();
  const multiplier = direction === 'asc' ? 1 : -1;
  return drivers.slice().sort((left, right) => {
    const leftKey = getDriverVehicleSortKey(left);
    const rightKey = getDriverVehicleSortKey(right);
    if (!leftKey || !rightKey) {
      if (!leftKey && rightKey) return 1;
      if (leftKey && !rightKey) return -1;
    }
    const result = leftKey.localeCompare(rightKey, undefined, {
      numeric: true,
      sensitivity: 'base'
    });
    if (result !== 0) return result * multiplier;
    return String(left.EMPLOYEE_CODE || '').localeCompare(String(right.EMPLOYEE_CODE || ''));
  });
}

export function sortDriversByEmployeeCode(drivers = [], direction = 'asc') {
  if (direction !== 'asc' && direction !== 'desc') return drivers.slice();
  const multiplier = direction === 'asc' ? 1 : -1;
  return drivers.slice().sort((left, right) => multiplier * String(left.EMPLOYEE_CODE || '')
    .localeCompare(String(right.EMPLOYEE_CODE || ''), undefined, { numeric: true, sensitivity: 'base' }));
}

// Document columns shown only with driver.sensitive.read; `field` holds the file reference.
export const DRIVER_DOCUMENT_COLUMNS = [
  { type: 'history', label: 'เอกสารพนักงาน', title: 'เอกสารประวัติผู้ประจำรถ' },
  {
    type: 'idcard', label: 'เอกสารบัตรปชช.', title: 'บัตรประชาชน', field: 'IDCARD_NAME'
  },
  {
    type: 'drivinglicense', label: 'เอกสารใบขับขี่', title: 'ใบขับขี่', field: 'DRIVINGLICENSE_NAME'
  },
  {
    type: 'health', label: 'เอกสารใบตรวจสุขภาพ', title: 'ใบตรวจสุขภาพ', field: 'HEALTHCHECKUP_NAME'
  },
  {
    type: 'criminalrecord', label: 'เอกสารประวัติอาชญากรรม', title: 'ประวัติอาชญากรรม', field: 'CRIMINALRECORD_NAME'
  }
];

const EXPIRY_DOCUMENTS = [['ใบขับขี่', 'DRIVER_LC_EXP'], ['บัตรประชาชน', 'IDCARD_EXP']];
const EXPIRY_WARNING_LEVELS = ['EXPIRED', '1_WEEK', '30_DAYS'];

// Documents that are expired or expire within 30 days; IDCARD_EXP is absent without
// driver.sensitive.read, so those users see the driving licence only.
export function getExpiringDriverDocuments(driver = {}) {
  return EXPIRY_DOCUMENTS
    .map(([label, field]) => ({ label, status: evaluateExpiryDate(driver[field]) }))
    .filter(({ status }) => EXPIRY_WARNING_LEVELS.includes(status.alertLevel));
}
