export const DRIVER_READ_PERMISSION = 'driver.read';
export const EMPLOYEE_READ_PERMISSION = 'employee.read';
export const VEHICLE_READ_PERMISSION = 'vehicle.read';
export const DRIVER_EXPORT_PERMISSION = 'driver.export';
export const DRIVER_SENSITIVE_READ_PERMISSION = 'driver.sensitive.read';
export const DRIVER_BANK_READ_PERMISSION = 'driver.bank.read';
export const VEHICLE_DOCUMENT_READ_PERMISSION = 'vehicle.document.read';
export const VEHICLE_INSPECTION_READ_PERMISSION = 'vehicle_inspection.read';
export const VEHICLE_INSPECTION_WRITE_PERMISSION = 'vehicle_inspection.write';
export const VEHICLE_INSPECTION_ACKNOWLEDGE_PERMISSION = 'vehicle_inspection.acknowledge';
export const VEHICLE_REGISTRATION_RECEIVE_PERMISSION = 'vehicle_inspection.registration_receive';
// Backend grants it by position (Supervisor, Assist Manager, Manager) and to AdminIT.
export const VEHICLE_REGISTRATION_APPROVE_PERMISSION = 'vehicle_inspection.registration_approve';
export const CHECKIN_USE_PERMISSION = 'checkin.use';

export function hasPermission(permissions, permission) {
  return Array.isArray(permissions)
    && typeof permission === 'string'
    && permissions.includes(permission);
}

export const canReadDriverInformation = (user) => (
  hasPermission(user && user.permissions, DRIVER_READ_PERMISSION)
);

// Company employee registry: Admin, AdminHR, AdminIT and Managing Director (Backend policy).
export const canReadEmployeeInformation = (user) => (
  hasPermission(user && user.permissions, EMPLOYEE_READ_PERMISSION)
);

export const canReadVehicleInspection = (user) => (
  hasPermission(user && user.permissions, VEHICLE_INSPECTION_READ_PERMISSION)
);
export const canWriteVehicleInspection = (user) => (
  hasPermission(user && user.permissions, VEHICLE_INSPECTION_WRITE_PERMISSION)
);
export const canAcknowledgeVehicleInspection = (user) => (
  hasPermission(user && user.permissions, VEHICLE_INSPECTION_ACKNOWLEDGE_PERMISSION)
);
export const canReceiveVehicleRegistration = (user) => (
  hasPermission(user && user.permissions, VEHICLE_REGISTRATION_RECEIVE_PERMISSION)
);
export const canApproveVehicleRegistration = (user) => (
  hasPermission(user && user.permissions, VEHICLE_REGISTRATION_APPROVE_PERMISSION)
);
// Off until the new-subcontract registration flow is released: hides its notification menu,
// inbox card and bell count. The registration page itself is unaffected.
export const REGISTRATION_NOTICE_ENABLED = false;
export const showsRegistrationNotice = (user) => (
  REGISTRATION_NOTICE_ENABLED && canReceiveVehicleRegistration(user)
);
export const canUseCheckin = (user) => (
  hasPermission(user && user.permissions, CHECKIN_USE_PERMISSION)
);
export const canExportDriverInformation = (user) => (
  hasPermission(user && user.permissions, DRIVER_EXPORT_PERMISSION)
);

export const canReadSensitiveDriverInformation = (user) => (
  hasPermission(user && user.permissions, DRIVER_SENSITIVE_READ_PERMISSION)
);

export const canReadDriverBankInformation = (user) => (
  hasPermission(user && user.permissions, DRIVER_BANK_READ_PERMISSION)
  || canReadSensitiveDriverInformation(user)
);

export const canReadTrips = (user) => hasPermission(user && user.permissions, 'trip.read');
export const canManageOpAccess = (user) => hasPermission(user && user.permissions, 'op_access.manage');
export const canUnlockTrips = (user) => hasPermission(user && user.permissions, 'trip.unlock');
export const canConfirmTrips = (user) => hasPermission(user && user.permissions, 'trip.confirm');
export const canCutTrips = (user) => hasPermission(user && user.permissions, 'trip.cut');
export const canReadConduct = (user) => hasPermission(user && user.permissions, 'conduct.read');
export const canWriteConduct = (user) => hasPermission(user && user.permissions, 'conduct.write');
