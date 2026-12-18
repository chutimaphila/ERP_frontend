/* global describe, expect, it */
import {
  canReadDriverInformation,
  canReadVehicleInspection,
  hasPermission
} from './permissions';

describe('server supplied ERP permissions', () => {
  it('allows Driver Information only when the backend profile grants driver.read', () => {
    expect(canReadDriverInformation({ role: 'Safety', permissions: ['driver.read'] })).toBe(true);
    expect(canReadDriverInformation({ role: 'OtherRole', permissions: [] })).toBe(false);
    expect(canReadDriverInformation({ role: 'Admin', permissions: [] })).toBe(false);
  });

  it('does not infer authorization from role names or malformed permission data', () => {
    expect(canReadDriverInformation({ role: 'AdminIT' })).toBe(false);
    expect(canReadDriverInformation({ role: 'Safety', permissions: 'driver.read' })).toBe(false);
    expect(hasPermission(['driver.read'], 'driver.export')).toBe(false);
  });

  it('requires the Backend supplied vehicle.read permission independently of driver.read', () => {
    expect(canReadVehicleInspection({ permissions: ['vehicle_inspection.read'] })).toBe(true);
    expect(canReadVehicleInspection({ permissions: ['vehicle.read'] })).toBe(false);
    expect(canReadVehicleInspection({ permissions: ['driver.read'] })).toBe(false);
    expect(canReadVehicleInspection({ role: 'Maintenance', permissions: [] })).toBe(false);
    expect(canReadVehicleInspection(null)).toBe(false);
  });
});
