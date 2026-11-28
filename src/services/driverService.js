import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_SAFETY_API_URL || 'http://localhost:8000';

const safetyClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

/**
 * รวมคำนำหน้า ชื่อ และนามสกุล เป็นบรรทัดเดียว
 */
export function buildFullName(item = {}) {
  const rawFullName = item.FULL_NAME || item.full_name;
  if (rawFullName && String(rawFullName).trim()) {
    return String(rawFullName)
      .replace(/\s+/g, ' ')
      .trim();
  }

  const combined = [item.TITLE_NAME, item.FNAME, item.LNAME]
    .map((part) => (part ? String(part).trim() : ''))
    .filter(Boolean)
    .join(' ');

  return combined.replace(/\s+/g, ' ').trim() || '-';
}

export function normalizeDriver(item = {}) {
  const source = item && typeof item === 'object' ? item : {};
  const code = source.CODE;
  const employeeCode = source.EMPLOYEE_CODE;

  if (typeof code !== 'string' || !code.trim() || code.trim().length > 64 || !/^[a-zA-Z0-9_-]+$/.test(code.trim())) {
    throw new Error('Invalid driver CODE.');
  }
  if (typeof employeeCode !== 'string' || !employeeCode.trim()) {
    throw new Error('Invalid driver EMPLOYEE_CODE.');
  }

  const normalized = {
    CODE: code.trim(),
    EMPLOYEE_CODE: employeeCode,
    TITLE_NAME: source.TITLE_NAME ?? null,
    FNAME: source.FNAME ?? null,
    LNAME: source.LNAME ?? null,
    EMPLOYEE_TYPE: source.EMPLOYEE_TYPE ?? null,
    POSIT: source.POSIT == null ? null : String(source.POSIT).trim(),
    DRIVER_LC_NO: source.DRIVER_LC_NO ?? null,
    DRIVER_LC_TYPE: source.DRIVER_LC_TYPE ?? null,
    DRIVER_LC_EXP: source.DRIVER_LC_EXP ?? null,
    HEALTHCHECKUP_DATE: source.HEALTHCHECKUP_DATE ?? null,
    M_CUSTOMER: source.M_CUSTOMER ?? null,
    UDATE: Object.prototype.hasOwnProperty.call(source, 'UDATE') ? source.UDATE : null,
    CUSTOMER_FULL_NAME: source.CUSTOMER_FULL_NAME ?? null,
    CUSTOMER_SHORT_NAME: source.CUSTOMER_SHORT_NAME ?? null,
    vehicles: Array.isArray(source.vehicles)
      ? source.vehicles
        .filter((vehicle) => vehicle && typeof vehicle === 'object' && !Array.isArray(vehicle))
        .map((vehicle) => ({
          VH_CODE: vehicle.VH_CODE ?? null,
          VH_REGIS_PLATE: vehicle.VH_REGIS_PLATE ?? null,
          VH_REGIS_PROVINCE: vehicle.VH_REGIS_PROVINCE ?? null,
          VH_TYPE: vehicle.VH_TYPE ?? null
        }))
      : []
  };

  return { ...normalized, FULL_NAME: buildFullName(normalized) };
}

export async function fetchDrivers(params = {}) {
  const response = await safetyClient.get('/driver/search.php', {
    params: {
      keyword: params.keyword ?? '',
      page: params.page ?? 1,
      limit: params.limit ?? 1000
    }
  });

  const payload = response.data;

  if (payload && (payload.success === false || payload.status === 'error')) {
    throw new Error(payload.message || 'ไม่สามารถดึงข้อมูลพนักงานขับรถได้');
  }

  let rawList = [];
  if (Array.isArray(payload)) {
    rawList = payload;
  } else if (Array.isArray(payload?.data)) {
    rawList = payload.data;
  }

  return {
    drivers: rawList.map(normalizeDriver),
    pagination: payload?.pagination || null
  };
}

export async function getDriverByCode(code) {
  const response = await safetyClient.get('/driver/get.php', {
    params: { code }
  });

  const payload = response.data;
  if (payload && (payload.success === false || payload.status === 'error')) {
    throw new Error(payload.message || 'ไม่พบข้อมูลพนักงานขับรถ');
  }

  return normalizeDriver(payload?.data || {});
}

export default {
  fetchDrivers,
  getDriverByCode,
  normalizeDriver,
  buildFullName
};
