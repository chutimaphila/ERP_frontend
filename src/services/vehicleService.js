import createSafetyApiClient from 'src/utils/safetyApiClient';
import { AUTH_CSRF_HEADER } from 'src/config';

const client = createSafetyApiClient({
  headers: { 'Content-Type': 'application/json' }
});

export const VEHICLE_EXPORT_COLUMNS = [
  'VH_CODE',
  'VH_TYPE',
  'VH_REGIS_PLATE',
  'TAX_EXP_DATE',
  'VH_GPS',
  'OWNER_NAME',
  'DRIVER_NAME',
  'CUSTOMER_SHORT_NAME'
];

function readEnvelope(response, expectedDataType) {
  const payload = response && response.data;
  if (!payload || payload.status !== 'success' || payload.success !== true
    || !expectedDataType(payload.data)) {
    throw new Error(payload && payload.message
      ? payload.message
      : 'Vehicle Information service returned an invalid response.');
  }
  return payload;
}

function nullableString(value) {
  return value == null ? null : String(value);
}

export function normalizeVehicle(row = {}) {
  const id = Number(row.ID);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new Error('Vehicle Information service returned an invalid record.');
  }
  return {
    ID: id,
    VH_CODE: nullableString(row.VH_CODE),
    VH_TYPE: nullableString(row.VH_TYPE),
    VH_REGIS_PLATE: nullableString(row.VH_REGIS_PLATE),
    VH_REGIS_PROVINCE: nullableString(row.VH_REGIS_PROVINCE),
    VH_GPS: nullableString(row.VH_GPS),
    CUSTOMER_SHORT_NAME: nullableString(row.CUSTOMER_SHORT_NAME),
    OWNER_NAME: nullableString(row.OWNER_NAME),
    DRIVER_NAME: nullableString(row.DRIVER_NAME),
    UDATE: nullableString(row.UDATE),
    TAX_EXP_DATE: nullableString(row.TAX_EXP_DATE)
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

function validateCsrfToken(token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
    throw new Error('A verified account session is required for vehicle export.');
  }
  return token;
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
      tax_status: 'ALL',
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
