/* global describe, expect, it */
import { canReadDriverInformation, hasPermission } from './permissions';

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
});
