import createSafetyApiClient from 'src/utils/safetyApiClient';
import { AUTH_CSRF_HEADER } from 'src/config';

const client = createSafetyApiClient({
  headers: { 'Content-Type': 'application/json' }
});

export const VEHICLE_EXPORT_COLUMNS = [
  'VH_CODE',
  'VH_TYPE',
  'VH_REGIS_PLATE',
  'VH_REGIS_PROVINCE',
  'TAX_EXP_DATE',
  'ACT_EXP_DATE',
  'INRC_EXP_DATE',
  'VH_GPS',
  'OWNER_NAME',
  'DRIVER_NAME',
  'CUSTOMER_SHORT_NAME',
  'UDATE'
];

function readEnvelope(response, expectedDataType) {
  const payload = response && response.data;
  if (!payload || payload.status !== 'success' || !expectedDataType(payload.data)) {
    throw new Error(payload && payload.message
      ? payload.message
      : 'Vehicle Information service returned an invalid response.');
  }
  return payload;
}

function nullableString(value) {
  return value == null ? null : String(value);
}

function validateCsrfToken(token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
    throw new Error('A verified account session is required for vehicle export.');
  }
  return token;
}

export function normalizeVehicle(row = {}) {
  const id = Number(row.ID);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new Error('Vehicle Information service returned an invalid record.');
  }
  const documents = row.DOCUMENTS && typeof row.DOCUMENTS === 'object' ? row.DOCUMENTS : {};
  return {
    ID: id,
    VH_CODE: nullableString(row.VH_CODE),
    VH_TYPE: nullableString(row.VH_TYPE),
    VH_REGIS_PLATE: nullableString(row.VH_REGIS_PLATE),
    VH_REGIS_PROVINCE: nullableString(row.VH_REGIS_PROVINCE),
    ACT_EXP_DATE: nullableString(row.ACT_EXP_DATE),
    INRC_EXP_DATE: nullableString(row.INRC_EXP_DATE),
    VH_GPS: nullableString(row.VH_GPS),
    CUSTOMER_SHORT_NAME: nullableString(row.CUSTOMER_SHORT_NAME),
    OWNER_NAME: nullableString(row.OWNER_NAME),
    DRIVER_NAME: nullableString(row.DRIVER_NAME),
    UDATE: nullableString(row.UDATE),
    TAX_EXP_DATE: nullableString(row.TAX_EXP_DATE),
    DOCUMENTS: {
      registration: documents.registration === true,
      insurance: documents.insurance === true,
      act: documents.act === true,
      tax: documents.tax === true
    }
  };
}

function normalizeOptions(options) {
  if (!Array.isArray(options)) return [];
  return options
    .filter((option) => option && typeof option.value === 'string')
    .map((option) => ({
      value: option.value,
      label: nullableString(option.label),
      missing: option.missing === true
    }));
}

export async function fetchVehicleFilters() {
  const response = await client.get('/api/vehicle/filters');
  const payload = readEnvelope(response, (data) => data && typeof data === 'object');
  const { data } = payload;
  return {
    customer: normalizeOptions(data.customer && data.customer.options),
    gps: normalizeOptions(data.gps && data.gps.options),
    taxStatus: normalizeOptions(data.tax_status && data.tax_status.options)
  };
}

export async function fetchVehicles({
  keyword = '', customer = 'ALL', gps = 'ALL', taxStatus = 'ALL', page = 1, limit = 25
} = {}) {
  const params = { page, limit };
  if (String(keyword).trim()) params.keyword = String(keyword).trim();
  if (customer !== 'ALL') params.customer = customer;
  if (gps !== 'ALL') params.gps = gps;
  if (taxStatus !== 'ALL') params.tax_status = taxStatus;

  const response = await client.get('/api/vehicle/read', { params });
  const payload = readEnvelope(response, (data) => Array.isArray(data));
  const { pagination } = payload;
  if (!pagination || !Number.isInteger(Number(pagination.total))
    || !Number.isInteger(Number(pagination.page))
    || !Number.isInteger(Number(pagination.limit))) {
    throw new Error('Vehicle Information service returned invalid pagination.');
  }
  return {
    vehicles: payload.data.map(normalizeVehicle),
    pagination: {
      total: Number(pagination.total),
      page: Number(pagination.page),
      limit: Number(pagination.limit),
      totalPages: Number(pagination.totalPages) || 0
    }
  };
}

export async function fetchVehicleTypes() {
  const first = await fetchVehicles({ limit: 1000 });
  const rows = [...first.vehicles];
  for (let page = 2; page <= first.pagination.totalPages; page += 1) {
    // eslint-disable-next-line no-await-in-loop
    const result = await fetchVehicles({ page, limit: 1000 });
    rows.push(...result.vehicles);
  }
  return Array.from(new Set(rows.map((row) => row.VH_TYPE).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, 'th'));
}

const VEHICLE_DETAIL_FIELDS = [
  'VH_CODE', 'VH_TYPE', 'VH_REGIS_PLATE', 'VH_REGIS_PROVINCE', 'VH_REGIS_DATE', 'VH_GPS',
  'VH_CHECKUP_DATE', 'VH_MIDYEAR_CHECKUP_DATE', 'INRC_NAME', 'INRC_POLICY_NO', 'INRC_EXP_DATE',
  'ACT_NAME', 'ACT_POLICY_NO', 'ACT_EXP_DATE', 'TAX_NUMBER', 'TAX_PAY_DATE', 'TAX_EXP_DATE',
  'TAX_REF_NO', 'DRIVER_CODE', 'DRIVER_CODE_OLD', 'DRIVER_NAME', 'OWNER_NAME', 'OWNER_ADDRESS',
  'OWNER_DISTRICTS', 'OWNER_AMPHURES', 'OWNER_PROVINCES', 'OWNER_ZIPCODE', 'OWNER_TEL',
  'CUSTOMER_SHORT_NAME', 'CUSTOMER_FULL_NAME', 'M_CUSTOMER', 'UDATE'
];

export async function fetchVehicleDetail(id) {
  if (!Number.isSafeInteger(Number(id)) || Number(id) < 1) {
    throw new Error('Invalid vehicle record.');
  }
  const response = await client.get('/api/vehicle/get', { params: { id: Number(id) } });
  const payload = readEnvelope(response, (data) => data && typeof data === 'object');
  const vehicle = payload.data;
  const detail = { ID: Number(vehicle.ID) };
  if (!Number.isSafeInteger(detail.ID) || detail.ID !== Number(id)) {
    throw new Error('Vehicle Information service returned an invalid record.');
  }
  VEHICLE_DETAIL_FIELDS.forEach((field) => {
    detail[field] = nullableString(vehicle[field]);
  });
  const documents = vehicle.DOCUMENTS && typeof vehicle.DOCUMENTS === 'object'
    ? vehicle.DOCUMENTS
    : {};
  detail.DOCUMENTS = {
    registration: documents.registration === true,
    checkup: documents.checkup === true,
    insurance: documents.insurance === true,
    act: documents.act === true,
    tax: documents.tax === true
  };
  return detail;
}

const VEHICLE_EDIT_FIELDS = [
  'VH_CODE', 'VH_TYPE', 'VH_REGIS_DATE', 'VH_GPS', 'VH_CHECKUP_DATE', 'VH_MIDYEAR_CHECKUP_DATE',
  'INRC_NAME', 'INRC_POLICY_NO', 'INRC_EXP_DATE', 'ACT_NAME', 'ACT_POLICY_NO', 'ACT_EXP_DATE',
  'TAX_NUMBER', 'TAX_PAY_DATE', 'TAX_EXP_DATE', 'TAX_REF_NO', 'DRIVER_CODE', 'DRIVER_CODE_OLD', 'DRIVER_NAME', 'OWNER_NAME',
  'OWNER_ADDRESS', 'OWNER_DISTRICTS', 'OWNER_AMPHURES', 'OWNER_PROVINCES', 'OWNER_ZIPCODE', 'OWNER_TEL', 'M_CUSTOMER'
];

export async function fetchVehicleCustomers() {
  const response = await client.get('/api/vehicle/customers');
  return readEnvelope(response, Array.isArray).data;
}

/** Filter options labelled "short name · full name"; a code missing from the master keeps its short name. */
export function withFullCustomerNames(options, masters) {
  const byCode = new Map((Array.isArray(masters) ? masters : []).map((item) => [item.CODE, item]));
  return options.map((option) => {
    const master = byCode.get(option.value) || {};
    const names = [option.label || master.SHORT_NAME, master.FULL_NAME]
      .filter((name, index, all) => name && all.indexOf(name) === index);
    return { ...option, label: names.join(' · ') || option.label };
  });
}

/** Factories the booking page may show: Operation users get only the ones assigned to them. */
export async function fetchBookingCustomers() {
  const response = await client.get('/api/booking/customers');
  return readEnvelope(response, Array.isArray).data;
}

export async function updateVehicle({ id, fields, csrfToken }) {
  const numericId = Number(id);
  if (!Number.isSafeInteger(numericId) || numericId < 1) {
    throw new Error('Invalid vehicle record.');
  }
  const token = validateCsrfToken(csrfToken);
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
    throw new Error('Vehicle fields are invalid.');
  }
  const entries = Object.entries(fields);
  if (entries.length === 0 || entries.some(([field]) => !VEHICLE_EDIT_FIELDS.includes(field))) {
    throw new Error('Vehicle fields are invalid.');
  }
  const response = await client.put('/api/vehicle/update', { id: numericId, fields }, {
    withCredentials: true,
    headers: {
      'Content-Type': 'application/json',
      [AUTH_CSRF_HEADER]: token
    }
  });
  readEnvelope(response, (data) => data && Number(data.id) === numericId);
  return response;
}

// Backend copies the row to vehicles_data_bk (with DDATE) and deletes it in one transaction.
export async function deleteVehicle({ id, csrfToken }) {
  const numericId = Number(id);
  if (!Number.isSafeInteger(numericId) || numericId < 1) {
    throw new Error('Invalid vehicle record.');
  }
  const token = validateCsrfToken(csrfToken);
  const response = await client.delete('/api/vehicle/delete', {
    data: { id: numericId },
    withCredentials: true,
    headers: {
      'Content-Type': 'application/json',
      [AUTH_CSRF_HEADER]: token
    }
  });
  readEnvelope(response, (data) => data && Number(data.id) === numericId);
  return numericId;
}

export async function createVehicle({ fields, files = {}, csrfToken }) {
  const token = validateCsrfToken(csrfToken);
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
    throw new Error('Vehicle fields are invalid.');
  }
  const required = ['VH_TYPE', 'VH_REGIS_PLATE', 'VH_REGIS_PROVINCE'];
  if (Object.keys(fields).some((field) => !VEHICLE_EDIT_FIELDS.includes(field)
    && !['VH_REGIS_PLATE', 'VH_REGIS_PROVINCE'].includes(field))
    || required.some((field) => typeof fields[field] !== 'string' || !fields[field].trim())) {
    throw new Error('Required vehicle fields are missing or invalid.');
  }
  const attachments = Object.entries(files).filter(([, file]) => Boolean(file));
  let body = { fields };
  if (attachments.length) {
    body = new FormData();
    body.append('fields', JSON.stringify(fields));
    body.append('documents', JSON.stringify(attachments.map(([type]) => type)));
    attachments.forEach(([type, file]) => body.append(type, file));
  }
  const response = await client.post('/api/vehicle/create', body, {
    withCredentials: true,
    headers: { 'Content-Type': attachments.length ? 'multipart/form-data' : 'application/json', [AUTH_CSRF_HEADER]: token }
  });
  const payload = readEnvelope(response, (data) => data && Number.isSafeInteger(Number(data.id))
    && Number(data.id) > 0);
  return Number(payload.data.id);
}

export async function exportVehicles({
  scope, ids = [], columns, filters, csrfToken
}) {
  const token = validateCsrfToken(csrfToken);
  if (!['SELECTED', 'FILTERED', 'ALL'].includes(scope)) {
    throw new Error('Invalid vehicle export scope.');
  }
  if (scope === 'SELECTED' && (!Array.isArray(ids) || ids.length === 0
    || ids.some((id) => !Number.isSafeInteger(id) || id < 1))) {
    throw new Error('Select at least one loaded vehicle to export.');
  }
  if (!Array.isArray(columns) || columns.length === 0
    || columns.some((column) => !VEHICLE_EXPORT_COLUMNS.includes(column))) {
    throw new Error('Select at least one approved vehicle export column.');
  }

  return client.post('/api/vehicle/export', {
    scope,
    ...(scope === 'SELECTED' ? { ids: Array.from(new Set(ids)) } : {}),
    columns: Array.from(new Set(columns)),
    filters: {
      keyword: filters.keyword || '',
      customer: filters.customer || 'ALL',
      gps: filters.gps || 'ALL',
      tax_status: filters.taxStatus || filters.tax_status || 'ALL',
      owner: 'ALL'
    }
  }, {
    withCredentials: true,
    responseType: 'blob',
    headers: {
      'Content-Type': 'application/json',
      [AUTH_CSRF_HEADER]: token
    }
  });
}

export async function fetchVehicleDocument(id, type) {
  const response = await client.get('/api/vehicle/document', {
    params: { id, type }, responseType: 'blob', withCredentials: true
  });
  const blob = response.data;
  if (!(blob instanceof Blob) || !blob.size
    || !['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(blob.type)) {
    throw new Error('ไม่สามารถแสดงเอกสารได้');
  }
  return blob;
}
