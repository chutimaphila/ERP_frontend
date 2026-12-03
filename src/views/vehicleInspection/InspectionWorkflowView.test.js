/* global describe, expect, it */
import { mapVehicleTypeToFormType } from './VehicleInformationStep';
import { isValidMileage } from './InspectionWorkflowView';

describe('Vehicle Inspection form validation and ERP vehicle type mapping', () => {
  it.each([
    ['BUS', 'BUS'],
    ['VAN', 'VAN'],
    ['MINIBUS', 'MINIBUS'],
    ['PICKUP', ''],
    ['VEHICLE_ADDON', ''],
    [null, ''],
    ['UNKNOWN', '']
  ])('maps ERP vehicle type %s to inspection type %s', (vehicleType, expected) => {
    expect(mapVehicleTypeToFormType(vehicleType)).toBe(expected);
  });

  it.each([
    ['0', true],
    ['00012', true],
    ['12.5', false],
    ['-1', false],
    ['1e2', false],
    ['', false],
    ['9007199254740992', false]
  ])('validates mileage value %s as %s', (value, expected) => {
    expect(isValidMileage(value)).toBe(expected);
  });
});
