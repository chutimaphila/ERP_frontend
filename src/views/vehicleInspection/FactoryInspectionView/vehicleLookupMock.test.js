/* global describe, expect, it */
import {
  MOCK_REQUEST_FAILURE_PLATE,
  mockVehicleFixtures
} from './mockVehicleFixtures';
import searchMockVehicleByPlate from './vehicleLookupMock';

describe('vehicle lookup mock data', () => {
  it('returns the complete synthetic vehicle by trimmed plate', async () => {
    await expect(searchMockVehicleByPlate(' MOCK-REG-001 '))
      .resolves.toEqual(mockVehicleFixtures[0]);
  });

  it('includes a fixture with missing driver information', async () => {
    await expect(searchMockVehicleByPlate('MOCK-REG-002'))
      .resolves.toMatchObject({ driverName: null });
  });

  it('includes a fixture with missing customer information', async () => {
    await expect(searchMockVehicleByPlate('MOCK-REG-003'))
      .resolves.toMatchObject({ customerFactory: null, customerShortName: null });
  });

  it('includes a fixture with only a customer short name', async () => {
    await expect(searchMockVehicleByPlate('MOCK-REG-005'))
      .resolves.toMatchObject({ customerFactory: null, customerShortName: 'โรงงาน E' });
  });

  it('includes identical full and short customer names without inventing an abbreviation', async () => {
    await expect(searchMockVehicleByPlate('MOCK-REG-006'))
      .resolves.toMatchObject({
        customerFactory: 'ชื่อบริษัทตัวอย่าง',
        customerShortName: 'ชื่อบริษัทตัวอย่าง'
      });
  });

  it('includes a long Thai customer name for responsive preview verification', async () => {
    await expect(searchMockVehicleByPlate('MOCK-REG-007'))
      .resolves.toMatchObject({
        customerFactory: 'บริษัทตัวอย่างที่มีชื่อภาษาไทยยาวเพื่อทดสอบการตัดบรรทัดและการแสดงผลบนหน้าจอขนาดเล็ก'
      });
  });

  it('includes a fixture with missing license type information', async () => {
    await expect(searchMockVehicleByPlate('MOCK-REG-004'))
      .resolves.toMatchObject({ drivingLicenseType: null });
  });

  it('returns null for an unknown registration plate', async () => {
    await expect(searchMockVehicleByPlate('UNKNOWN-PLATE')).resolves.toBeNull();
  });

  it('simulates a request failure for the designated mock plate', async () => {
    await expect(searchMockVehicleByPlate(MOCK_REQUEST_FAILURE_PLATE))
      .rejects.toThrow('Simulated vehicle lookup request failure.');
  });
});
