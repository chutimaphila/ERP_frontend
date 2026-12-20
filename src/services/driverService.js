import { AUTH_CSRF_HEADER } from 'src/config';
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

export function buildEnglishFullName(item = {}) {
  return [item.EnglishTitlename, item.EnglishFirstname, item.EnglishLastname]
    .map((part) => (part ? String(part).trim() : ''))
    .filter(Boolean)
    .join(' ') || '-';
}

export function buildDriverAddress(item = {}) {
  return [
    item.ADDRESS,
    item.DISTRICTS && `ต.${item.DISTRICTS}`,
    item.AMPHURES && `อ.${item.AMPHURES}`,
    item.PROVINCES && `จ.${item.PROVINCES}`,
    item.ZIPCODE
  ]
    .map((part) => (part == null ? '' : String(part).trim()))
    .filter(Boolean)
    .join(' ') || '-';
}

export function normalizeDriver(
  item = {},
  {
    includeProfileDetails = false,
    includeExportDetails = false,
    includeDocumentReferences = false
  } = {}
) {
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

  const profileDetails = includeProfileDetails ? {
    DEPT: source.DEPT ?? null,
    DRIVER_LC_ISSUE: source.DRIVER_LC_ISSUE ?? null,
    TEL: source.TEL ?? null,
    EnglishTitlename: source.EnglishTitlename ?? null,
    EnglishFirstname: source.EnglishFirstname ?? null,
    EnglishLastname: source.EnglishLastname ?? null,
    BDATE: source.BDATE ?? null,
    RESIGN: source.RESIGN ?? null,
    IDENNO: source.IDENNO ?? null,
    IDCARD_EXP: source.IDCARD_EXP ?? null,
    IDCARD_NAME: source.IDCARD_NAME ?? null,
    ADDRESS: source.ADDRESS ?? null,
    DISTRICTS: source.DISTRICTS ?? null,
    AMPHURES: source.AMPHURES ?? null,
    PROVINCES: source.PROVINCES ?? null,
    ZIPCODE: source.ZIPCODE ?? null,
    BANK_ACCOUNT: source.BANK_ACCOUNT ?? null,
    BANK_NAME: source.BANK_NAME ?? null,
    BANK_OWNER: source.BANK_OWNER ?? null,
    DRIVER_LC_ISSUE_LOCA: source.DRIVER_LC_ISSUE_LOCA ?? null,
    HEALTHCHECKUP_NAME: source.HEALTHCHECKUP_NAME ?? null,
    CRIMINALRECORD_NAME: source.CRIMINALRECORD_NAME ?? null,
    DRIVINGLICENSE_NAME: source.DRIVINGLICENSE_NAME ?? null,
    PROFILEIMAGE_NAME: source.PROFILEIMAGE_NAME ?? null
  } : {};

  // Registry list fields. The Backend omits RFID, IDCARD_EXP and document file
  // references for users without driver.sensitive.read.
  const documentReferences = includeDocumentReferences ? {
    DEPT: source.DEPT ?? null,
    RFID: source.RFID ?? null,
    IDCARD_EXP: source.IDCARD_EXP ?? null,
    TEL: source.TEL ?? null,
    PROFILEIMAGE_NAME: source.PROFILEIMAGE_NAME ?? null,
    IDCARD_NAME: source.IDCARD_NAME ?? null,
    DRIVINGLICENSE_NAME: source.DRIVINGLICENSE_NAME ?? null,
    HEALTHCHECKUP_NAME: source.HEALTHCHECKUP_NAME ?? null,
    CRIMINALRECORD_NAME: source.CRIMINALRECORD_NAME ?? null
  } : {};

  const exportDetails = includeExportDetails ? {
    TITLE_NAME: source.TITLE_NAME ?? null,
    DEPT: source.DEPT ?? null,
    TEL: source.TEL ?? null,
    RFID: source.RFID ?? null,
    DRIVER_LC_ISSUE: source.DRIVER_LC_ISSUE ?? null,
    EnglishTitlename: source.EnglishTitlename ?? null,
    EnglishFirstname: source.EnglishFirstname ?? null,
    EnglishLastname: source.EnglishLastname ?? null,
    BDATE: source.BDATE ?? null,
    IDENNO: source.IDENNO ?? null,
    IDCARD_EXP: source.IDCARD_EXP ?? null,
    IDCARD_AVAILABLE: typeof source.IDCARD_NAME === 'string'
      ? Boolean(source.IDCARD_NAME.trim())
      : null,
    ADDRESS: source.ADDRESS ?? null,
    DISTRICTS: source.DISTRICTS ?? null,
    AMPHURES: source.AMPHURES ?? null,
    PROVINCES: source.PROVINCES ?? null,
    ZIPCODE: source.ZIPCODE ?? null,
    BANK_ACCOUNT: source.BANK_ACCOUNT ?? null,
    BANK_NAME: source.BANK_NAME ?? null,
    BANK_OWNER: source.BANK_OWNER ?? null,
    DRIVER_LC_ISSUE_LOCA: source.DRIVER_LC_ISSUE_LOCA ?? null,
    CRIMINALRECORD_AVAILABLE: typeof source.documents?.criminalRecord?.available === 'boolean'
      ? source.documents.criminalRecord.available
      : null
  } : {};

  return {
    ...normalized,
    ...documentReferences,
    ...exportDetails,
    ...profileDetails,
    FULL_NAME: buildFullName(normalized)
  };
}

// The company employee registry reuses the driver pipeline on its own endpoints (employee.read).
const REGISTRY_PATHS = {
  driver: {
    list: '/api/driver/read',
    get: '/api/driver/get',
    profile: '/api/download/employee_profile',
    health: '/api/download/employee_healthcheckup',
    drivinglicense: '/api/download/employee_drivinglicense',
    criminalrecord: '/api/download/employee_criminalrecord',
    idcard: '/api/download/employee_idcard'
  },
  employee: {
    list: '/api/employee/read',
    get: '/api/employee/get',
    profile: '/api/employee/profile-image',
    health: '/api/employee/health-check-document',
    drivinglicense: '/api/employee/driving-license-document',
    criminalrecord: '/api/employee/criminal-record-document',
    idcard: '/api/employee/id-card-document'
  }
};

function registryPaths(registry = 'driver') {
  const paths = REGISTRY_PATHS[registry];
  if (!paths) throw new Error('Unknown registry.');
  return paths;
}

export async function fetchDrivers(params = {}) {
  const paths = registryPaths(params.registry);
  const query = {};
  const keyword = params.keyword ?? '';
  const page = params.page ?? 1;
  const limit = params.limit ?? 1000;

  if (typeof keyword !== 'string' || keyword.trim() !== '') query.keyword = keyword;
  if (page !== 1 && page !== '1') query.page = page;
  if (limit !== 1000 && limit !== '1000') query.limit = limit;

  const response = Object.keys(query).length > 0
    ? await safetyClient.get(paths.list, { params: query })
    : await safetyClient.get(paths.list);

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
    drivers: rawList.map((item) => normalizeDriver(item, {
      includeExportDetails: params.includeExportDetails === true,
      includeDocumentReferences: params.includeDocumentReferences === true
    })),
    pagination: payload?.pagination || null
  };
}

export async function getDriverByCode(code, registry = 'driver') {
  const response = await safetyClient.get(registryPaths(registry).get, {
    params: { code }
  });

  const payload = response.data;
  if (payload && (payload.success === false || payload.status === 'error')) {
    throw new Error(payload.message || 'ไม่พบข้อมูลพนักงานขับรถ');
  }

  return normalizeDriver(payload?.data || {}, { includeProfileDetails: true });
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

export const getDriverProfileImage = (fileReference, registry = 'driver') => getDriverBinary(
  registryPaths(registry).profile, 'profile', fileReference, ['image/jpeg', 'image/png', 'image/webp']
);

export const getDriverHealthCheckDocument = (fileReference, registry = 'driver') => getDriverBinary(
  registryPaths(registry).health, 'healthcheck_file', fileReference, ['application/pdf']
);

export async function getDriverEmployeeDocument(reference, type, registry = 'driver') {
  if (!['drivinglicense', 'criminalrecord', 'idcard'].includes(type)) {
    throw new Error('Invalid employee document type.');
  }

  if (typeof reference !== 'string' || !reference.trim()) {
    throw new Error('Invalid document reference.');
  }
  const parameterNames = {
    drivinglicense: 'drivinglicense',
    criminalrecord: 'criminalrecord_file',
    idcard: 'idcard'
  };
  const path = registryPaths(registry)[type];
  const parameterName = parameterNames[type];
  return getDriverBinary(
    path,
    parameterName,
    reference,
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
  buildFullName,
  buildEnglishFullName,
  buildDriverAddress
};

// registry 'driver' -> /api/driver/*, 'employee' -> /api/employee/* (non-driver positions).
export async function writeDriver(action, code, fields, csrfToken, files = {}, { registry = 'driver', reason } = {}) {
  if (!['create', 'update', 'resign'].includes(action) || !['driver', 'employee'].includes(registry)
    || !/^[a-f0-9]{64}$/i.test(csrfToken || '')) {
    throw new Error('ไม่สามารถยืนยันสิทธิ์การบันทึกได้');
  }
  let payload = action === 'create' ? { fields } : { code };
  if (action === 'update') payload.fields = fields;
  if (action === 'resign') payload.reason = reason;
  const config = { headers: { [AUTH_CSRF_HEADER]: csrfToken }, withCredentials: true };
  const attachments = Object.entries(files).filter(([, file]) => Boolean(file));
  if (action === 'create' && attachments.length) {
    payload = new FormData();
    payload.append('fields', JSON.stringify(fields));
    payload.append('documents', JSON.stringify(attachments.map(([key]) => key)));
    attachments.forEach(([key, file]) => payload.append(key, file));
    config.headers['Content-Type'] = 'multipart/form-data';
  }
  const response = action === 'update'
    ? await safetyClient.patch(`/api/${registry}/update`, payload, config)
    : await safetyClient.post(`/api/${registry}/${action}`, payload, config);
  if (response.data?.status !== 'success' || !response.data?.data?.code) {
    throw new Error('บันทึกข้อมูลไม่สำเร็จ');
  }
}

/** Combo-box choices for the add/edit form: DEPT, POSIT, TITLE_NAME, BANK_NAME, EMPLOYEE_TYPE. */
export async function fetchEmployeeOptions(registry = 'driver') {
  if (!['driver', 'employee'].includes(registry)) throw new Error('Unknown registry');
  const response = await safetyClient.get(`/api/${registry}/options`, { withCredentials: true });
  if (response.data?.status !== 'success') throw new Error('โหลดรายการตัวเลือกไม่สำเร็จ');
  return response.data.data || {};
}

/**
 * Replace one stored document (or the profile photo) of a driver, company employee or vehicle.
 * The backend deletes the previous file after the new one is saved.
 */
export async function replaceDocument({
  registry, locator, type, file, csrfToken
}) {
  if (!['driver', 'employee', 'vehicle'].includes(registry) || !file || !/^[a-f0-9]{64}$/i.test(csrfToken || '')) {
    throw new Error('ไม่สามารถยืนยันสิทธิ์การอัปโหลดได้');
  }
  const payload = new FormData();
  payload.append(registry === 'vehicle' ? 'id' : 'code', String(locator));
  payload.append('type', type);
  payload.append('file', file);
  const response = await safetyClient.post(`/api/${registry}/document-replace`, payload, {
    headers: { [AUTH_CSRF_HEADER]: csrfToken, 'Content-Type': 'multipart/form-data' },
    withCredentials: true
  });
  if (response.data?.status !== 'success' || !response.data?.data?.reference) {
    throw new Error('อัปโหลดเอกสารไม่สำเร็จ');
  }
  return response.data.data.reference;
}
