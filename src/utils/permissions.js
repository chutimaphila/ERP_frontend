export const DRIVER_READ_PERMISSION = 'driver.read';
export const DRIVER_EXPORT_PERMISSION = 'driver.export';
export const DRIVER_SENSITIVE_READ_PERMISSION = 'driver.sensitive.read';

export function hasPermission(permissions, permission) {
  return Array.isArray(permissions)
    && typeof permission === 'string'
    && permissions.includes(permission);
}

export const canReadDriverInformation = (user) => (
  hasPermission(user && user.permissions, DRIVER_READ_PERMISSION)
);

export const canExportDriverInformation = (user) => (
  hasPermission(user && user.permissions, DRIVER_EXPORT_PERMISSION)
);

export const canReadSensitiveDriverInformation = (user) => (
  hasPermission(user && user.permissions, DRIVER_SENSITIVE_READ_PERMISSION)
);
