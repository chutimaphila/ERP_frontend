export const DRIVER_READ_PERMISSION = 'driver.read';
export const VEHICLE_READ_PERMISSION = 'vehicle.read';

export function hasPermission(permissions, permission) {
  return Array.isArray(permissions)
    && typeof permission === 'string'
    && permissions.includes(permission);
}

export const canReadDriverInformation = (user) => (
  hasPermission(user && user.permissions, DRIVER_READ_PERMISSION)
);

export const canReadVehicleInspection = (user) => (
  hasPermission(user && user.permissions, VEHICLE_READ_PERMISSION)
);
