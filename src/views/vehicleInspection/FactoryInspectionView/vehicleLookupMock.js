import {
  MOCK_REQUEST_FAILURE_PLATE,
  mockVehicleFixtures
} from './mockVehicleFixtures';

const MOCK_LOOKUP_DELAY_MS = 300;

async function searchMockVehicleByPlate(registrationPlate) {
  const normalizedPlate = typeof registrationPlate === 'string'
    ? registrationPlate.trim().toUpperCase()
    : '';

  await new Promise((resolve) => setTimeout(resolve, MOCK_LOOKUP_DELAY_MS));

  if (normalizedPlate === MOCK_REQUEST_FAILURE_PLATE) {
    throw new Error('Simulated vehicle lookup request failure.');
  }

  return mockVehicleFixtures.find((vehicle) => (
    vehicle.registrationPlate.toUpperCase() === normalizedPlate
  )) || null;
}

export default searchMockVehicleByPlate;
