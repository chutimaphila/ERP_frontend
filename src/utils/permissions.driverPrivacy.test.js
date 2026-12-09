/* global describe, expect, it */
import {
  canExportDriverInformation,
  canReadSensitiveDriverInformation
} from './permissions';

const OFFICE_ROLES = [
  'Account', 'Operation', 'Marketing', 'Maintenance', 'Admin', 'AdminHR',
  'Managing Director', 'Safety', 'AdminIT'
];
const RESTRICTED_ROLES = [
  'AdminIT', 'Safety', 'Account', 'Operation', 'Marketing', 'Maintenance', 'Managing Director'
];

describe('Driver Information effective permission checks', () => {
  it('allows export only from the effective driver.export permission', () => {
    OFFICE_ROLES.forEach((role) => {
      expect(canExportDriverInformation({ role, permissions: ['driver.export'] })).toBe(true);
    });
    expect(canExportDriverInformation({ role: 'Admin', permissions: [] })).toBe(false);
    expect(canExportDriverInformation({ role: 'AdminIT', permissions: undefined })).toBe(false);
  });

  it('does not infer sensitive access from role or navigation administrator status', () => {
    expect(canReadSensitiveDriverInformation({ role: 'Admin', permissions: [] })).toBe(false);
    expect(canReadSensitiveDriverInformation({ role: 'AdminIT', permissions: [] })).toBe(false);
    expect(canReadSensitiveDriverInformation({ permissions: null })).toBe(false);
    expect(canReadSensitiveDriverInformation({ permissions: ['driver.sensitive.read'] })).toBe(true);
    RESTRICTED_ROLES.forEach((role) => {
      expect(canReadSensitiveDriverInformation({
        role,
        permissions: ['driver.read', 'driver.export']
      })).toBe(false);
    });
  });
});
