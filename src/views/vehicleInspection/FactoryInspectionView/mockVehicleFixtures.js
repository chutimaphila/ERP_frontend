export const MOCK_REQUEST_FAILURE_PLATE = 'MOCK-REQUEST-ERROR';

export const mockVehicleFixtures = [
  {
    registrationPlate: 'MOCK-REG-001',
    driverName: 'ผู้ขับรถจำลอง A',
    customerFactory: 'โรงงานจำลอง A',
    drivingLicenseType: 'ประเภทใบขับขี่จำลอง A'
  },
  {
    registrationPlate: 'MOCK-REG-002',
    driverName: null,
    customerFactory: 'โรงงานจำลอง B',
    drivingLicenseType: 'ประเภทใบขับขี่จำลอง B'
  },
  {
    registrationPlate: 'MOCK-REG-003',
    driverName: 'ผู้ขับรถจำลอง C',
    customerFactory: null,
    drivingLicenseType: 'ประเภทใบขับขี่จำลอง C'
  },
  {
    registrationPlate: 'MOCK-REG-004',
    driverName: 'ผู้ขับรถจำลอง D',
    customerFactory: 'โรงงานจำลอง D',
    drivingLicenseType: null
  }
];
