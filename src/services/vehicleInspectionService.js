import createSafetyApiClient from 'src/utils/safetyApiClient';

const vehicleInspectionClient = createSafetyApiClient();
const VEHICLE_LOOKUP_ENDPOINT = '/api/vehicle-inspection/vehicle';
const VEHICLE_SEARCH_ENDPOINT = '/api/vehicle-inspection/search';
const DEFAULT_SEARCH_LIMIT = 20;

function createLookupError(code, status = null) {
  const error = new Error('Vehicle lookup request failed.');
  error.code = code;
  error.status = status;
  return error;
}

function normalizePlate(value) {
  if (typeof value !== 'string') {
    throw createLookupError('INVALID_REGISTRATION', 400);
  }

  const plate = value.trim();
  const characterCount = Array.from(plate).length;
  const containsControlCharacter = Array.from(plate).some((character) => {
    const codePoint = character.codePointAt(0);
    return codePoint <= 0x1f || (codePoint >= 0x7f && codePoint <= 0x9f);
  });
  if (!plate || characterCount > 50 || containsControlCharacter) {
    throw createLookupError('INVALID_REGISTRATION', 400);
  }

  return plate;
}

function normalizeSearchKeyword(value) {
  return normalizePlate(value);
}

function readVehicleResponse(response) {
  const envelope = response && response.data;
  const data = envelope && envelope.data;
  const isNullableText = (value) => value === null || typeof value === 'string';
  const customerShortName = Object.prototype.hasOwnProperty.call(data || {}, 'customerShortName')
    ? data.customerShortName
    : null;
  const vehicleType = Object.prototype.hasOwnProperty.call(data || {}, 'vehicleType')
    ? data.vehicleType
    : null;

  if (!envelope || envelope.status !== 'success' || !data
    || typeof data.vehicleId !== 'string' || !data.vehicleId.trim()
    || typeof data.registrationPlate !== 'string'
    || !isNullableText(vehicleType)
    || !isNullableText(data.driverName)
    || !isNullableText(data.customerFactory)
    || !isNullableText(customerShortName)
    || !isNullableText(data.drivingLicenseType)) {
    throw createLookupError('INVALID_RESPONSE', response ? response.status : null);
  }

  return {
    vehicleId: data.vehicleId,
    registrationPlate: data.registrationPlate,
    vehicleType,
    driverName: data.driverName,
    customerFactory: data.customerFactory,
    customerShortName,
    drivingLicenseType: data.drivingLicenseType
  };
}

function readSearchResponse(response) {
  const envelope = response && response.data;
  const data = envelope && envelope.data;
  const pagination = envelope && envelope.pagination;
  const validSearchRow = (row) => row
    && typeof row.vehicleId === 'string'
    && row.vehicleId.trim() !== ''
    && typeof row.registrationPlate === 'string'
    && (row.vehicleType === null || typeof row.vehicleType === 'string')
    && (row.customerShortName === null || typeof row.customerShortName === 'string');

  if (!envelope || envelope.status !== 'success' || !Array.isArray(data)
    || !data.every(validSearchRow) || !pagination
    || !Number.isInteger(pagination.total) || pagination.total < 0
    || !Number.isInteger(pagination.page) || pagination.page < 1
    || !Number.isInteger(pagination.limit) || pagination.limit < 1
    || !Number.isInteger(pagination.totalPages) || pagination.totalPages < 0) {
    throw createLookupError('INVALID_RESPONSE', response ? response.status : null);
  }

  return {
    data: data.map((row) => ({
      vehicleId: row.vehicleId,
      registrationPlate: row.registrationPlate,
      vehicleType: row.vehicleType,
      customerShortName: row.customerShortName
    })),
    pagination: {
      total: pagination.total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: pagination.totalPages
    }
  };
}

function mapRequestError(error, allowNotFound = true) {
  if (error && error.code === 'API_CONFIGURATION_ERROR') {
    return createLookupError('API_CONFIGURATION_ERROR');
  }

  const status = error && error.response ? error.response.status : null;
  if (status === 404 && allowNotFound) return null;
  if (status === 400) throw createLookupError('INVALID_REGISTRATION', status);
  if (status === 401) throw createLookupError('AUTHENTICATION_REQUIRED', status);
  if (status === 403) throw createLookupError('ACCESS_FORBIDDEN', status);
  if (status === 500) throw createLookupError('SERVER_ERROR', status);
  if (status) throw createLookupError('HTTP_ERROR', status);
  return createLookupError('NETWORK_ERROR');
}

export async function getVehicleByPlate(registrationPlate) {
  const plate = normalizePlate(registrationPlate);
  let response;

  try {
    response = await vehicleInspectionClient.get(VEHICLE_LOOKUP_ENDPOINT, {
      params: { plate }
    });
  } catch (requestError) {
    const mappedError = mapRequestError(requestError);
    if (mappedError === null) return null;
    throw mappedError;
  }

  if (response && response.status === 404) return null;
  return readVehicleResponse(response);
}

export async function searchVehicles(keyword, options = {}) {
  const normalizedKeyword = normalizeSearchKeyword(keyword);
  const page = options.page === undefined ? 1 : options.page;
  const limit = options.limit === undefined ? DEFAULT_SEARCH_LIMIT : options.limit;
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit)
    || limit < 1 || limit > 1000) {
    throw createLookupError('INVALID_SEARCH_PAGINATION', 400);
  }

  let response;
  try {
    response = await vehicleInspectionClient.get(VEHICLE_SEARCH_ENDPOINT, {
      params: { keyword: normalizedKeyword, page, limit }
    });
  } catch (requestError) {
    throw mapRequestError(requestError, false);
  }

  return readSearchResponse(response);
}

export default getVehicleByPlate;
