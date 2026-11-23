import axios from 'axios';
import { formatDateToAD } from 'src/utils/dateConverter';

const API_BASE_URL =
  process.env.REACT_APP_SAFETY_API_URL || 'http://localhost:8000';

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
    .map(part => (part ? String(part).trim() : ''))
    .filter(Boolean)
    .join(' ');

  return combined.replace(/\s+/g, ' ').trim() || '-';
}

export function normalizeDriver(item = {}) {
  return {
    ...item,
    EMPLOYEE_CODE: item.EMPLOYEE_CODE || '',
    TITLE_NAME: item.TITLE_NAME || '',
    FNAME: item.FNAME || '',
    LNAME: item.LNAME || '',
    FULL_NAME: buildFullName(item),
    POSIT: item.POSIT ? String(item.POSIT).trim() : '',
    VH_REGIS_PLATE: item.VH_REGIS_PLATE || '-',
    DRIVER_LC_NO: item.DRIVER_LC_NO || '-',
    DRIVER_LC_TYPE: item.DRIVER_LC_TYPE || '-',
    DRIVER_LC_ISSUE: formatDateToAD(item.DRIVER_LC_ISSUE, { fallback: '' }),
    DRIVER_LC_EXP: formatDateToAD(item.DRIVER_LC_EXP, { fallback: '' }),
    IDCARD_EXP: formatDateToAD(item.IDCARD_EXP, { fallback: '' }),
    HEALTHCHECKUP_DATE: formatDateToAD(item.HEALTHCHECKUP_DATE, {
      fallback: '-'
    }),
    REGISTOR: formatDateToAD(item.REGISTOR, { fallback: '-' }),
    M_CUSTOMER: item.M_CUSTOMER || item.FACTORY_NAME || '-',
    UDATE: formatDateToAD(item.UDATE, { fallback: '-', preserveTime: true })
  };
}

/**
 * เรียก GET http://localhost:8000/driver/search.php?keyword=&page=1&limit=100
 */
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

  const rawList = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.data)
    ? payload.data
    : [];

  return {
    drivers: rawList.map(normalizeDriver),
    pagination: payload?.pagination || null
  };
}

export async function getDriverByCode(employeeCode) {
  const response = await safetyClient.get('/driver/get.php', {
    params: { employee_code: employeeCode }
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
