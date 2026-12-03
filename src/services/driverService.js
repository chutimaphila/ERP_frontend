import createSafetyApiClient from 'src/utils/safetyApiClient';

const safetyClient = createSafetyApiClient({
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

  if (
    typeof code !== 'string'
    || !code.trim()
    || code.trim().length > 64
    || !/^[a-zA-Z0-9_-]+$/.test(code.trim())
  ) {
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
    REGISTOR: Object.prototype.hasOwnProperty.call(source, 'REGISTOR')
      ? source.REGISTOR
      : null,
    documents: source.documents && typeof source.documents === 'object'
      && !Array.isArray(source.documents)
      ? {
        criminalRecord: typeof source.documents.criminalRecord?.available === 'boolean'
          ? { available: source.documents.criminalRecord.available }
          : null,
        drivingLicense: typeof source.documents.drivingLicense?.available === 'boolean'
          ? { available: source.documents.drivingLicense.available }
          : null
      }
      : null,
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
  const query = {};
  const keyword = params.keyword ?? '';
  const page = params.page ?? 1;
  const limit = params.limit ?? 1000;

  if (typeof keyword !== 'string' || keyword.trim() !== '') query.keyword = keyword;
  if (page !== 1 && page !== '1') query.page = page;
  if (limit !== 1000 && limit !== '1000') query.limit = limit;

  const response = Object.keys(query).length > 0
    ? await safetyClient.get('/api/driver/read', { params: query })
    : await safetyClient.get('/api/driver/read');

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
  const response = await safetyClient.get('/api/driver/get', {
    params: { code }
  });

  const payload = response.data;
  if (payload && (payload.success === false || payload.status === 'error')) {
    throw new Error(payload.message || 'ไม่พบข้อมูลพนักงานขับรถ');
  }

  return normalizeDriver(payload?.data || {});
}

function readBlobText(blob) {
  if (typeof blob.text === 'function') return blob.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

async function validateDriverBinaryResponse(response, acceptedTypes) {
  const responseContentType = response.headers && response.headers['content-type'];
  const contentType = String(responseContentType || '')
    .split(';')[0].trim().toLowerCase();
  const blob = response.data;
  if (contentType === 'application/json' || contentType.endsWith('+json')) {
    let payload = {};
    try {
      payload = JSON.parse(await readBlobText(blob));
    } catch (error) {
      payload = {};
    }
    const apiError = new Error(payload.message || 'Unsupported file response.');
    apiError.status = response.status;
    apiError.code = 'INVALID_FILE_RESPONSE';
    throw apiError;
  }
  if (!acceptedTypes.includes(contentType) || !(blob instanceof Blob) || blob.size === 0) {
    const error = new Error('Unsupported or empty file response.');
    error.status = response.status;
    error.code = 'INVALID_FILE_RESPONSE';
    throw error;
  }
  return blob;
}

async function getDriverBinaryWithParams(path, params, acceptedTypes) {
  let response;
  try {
    response = await safetyClient.get(path, {
      params,
      responseType: 'blob'
    });
  } catch (requestError) {
    const responseBlob = requestError.response && requestError.response.data;
    const errorHeaders = requestError.response && requestError.response.headers;
    if (responseBlob instanceof Blob && /json/i.test(
      errorHeaders ? errorHeaders['content-type'] : ''
    )) {
      try {
        const payload = JSON.parse(await readBlobText(responseBlob));
        requestError.message = payload.message || requestError.message;
      } catch (parseError) {
        // Keep the transport error when the error body is not valid JSON.
      }
    }
    throw requestError;
  }
  return validateDriverBinaryResponse(response, acceptedTypes);
}

async function getDriverBinary(path, parameterName, value, acceptedTypes) {
  return getDriverBinaryWithParams(path, { [parameterName]: value }, acceptedTypes);
}

export const getDriverProfileImage = (code) => getDriverBinary(
  '/api/download/employee_profile', 'profile', code, ['image/jpeg', 'image/png', 'image/webp']
);

export const getDriverHealthCheckDocument = (code) => getDriverBinary(
  '/api/download/employee_healthcheckup', 'healthcheck_file', code, ['application/pdf']
);

export async function getDriverEmployeeDocument(employeeCode, type) {
  if (typeof employeeCode !== 'string' || !employeeCode.trim()) {
    throw new Error('Invalid employee code.');
  }
  const documentRequests = {
    drivinglicense: {
      path: '/api/download/employee_drivinglicense',
      parameterName: 'drivinglicense'
    },
    criminalrecord: {
      path: '/api/download/employee_criminalrecord',
      parameterName: 'criminalrecord_file'
    }
  };
  const documentRequest = documentRequests[type];
  if (!documentRequest) {
    throw new Error('Invalid employee document type.');
  }

  return getDriverBinary(
    documentRequest.path,
    documentRequest.parameterName,
    employeeCode,
    ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  );
}

export default {
  fetchDrivers,
  getDriverByCode,
  getDriverProfileImage,
  getDriverHealthCheckDocument,
  getDriverEmployeeDocument,
  normalizeDriver,
  buildFullName
};
