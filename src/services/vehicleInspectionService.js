import createSafetyApiClient from 'src/utils/safetyApiClient';

const vehicleInspectionClient = createSafetyApiClient();
const VEHICLE_LOOKUP_ENDPOINT = '/api/vehicle-inspection/vehicle';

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

function readVehicleResponse(response) {
  const envelope = response && response.data;
  const data = envelope && envelope.data;
  const isNullableText = (value) => value === null || typeof value === 'string';
  const customerShortName = Object.prototype.hasOwnProperty.call(data || {}, 'customerShortName')
    ? data.customerShortName
    : null;

  if (!envelope || envelope.status !== 'success' || !data
    || typeof data.vehicleId !== 'string' || !data.vehicleId.trim()
    || typeof data.registrationPlate !== 'string'
    || !isNullableText(data.driverName)
    || !isNullableText(data.customerFactory)
    || !isNullableText(customerShortName)
    || !isNullableText(data.drivingLicenseType)) {
    throw createLookupError('INVALID_RESPONSE', response ? response.status : null);
  }

  return {
    vehicleId: data.vehicleId,
    registrationPlate: data.registrationPlate,
    driverName: data.driverName,
    customerFactory: data.customerFactory,
    customerShortName,
    drivingLicenseType: data.drivingLicenseType
  };
}

function mapRequestError(error) {
  if (error && error.code === 'API_CONFIGURATION_ERROR') {
    return createLookupError('API_CONFIGURATION_ERROR');
  }

  const status = error && error.response ? error.response.status : null;
  if (status === 404) return null;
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

export default getVehicleByPlate;
