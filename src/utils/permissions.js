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
// Resigned employees and deleted vehicles (Admin, AdminHR, AdminIT);
// resignation reasons for AdminHR and AdminIT only.
export const ARCHIVE_READ_PERMISSION = 'archive.read';
export const ARCHIVE_RESTORE_PERMISSION = 'archive.restore';
export const ARCHIVE_REASON_READ_PERMISSION = 'archive.reason.read';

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
// KPN DRIVER's readiness board in the ERP; Operation and AdminIT (Backend config/authorization.php)
export const canReadDriverReadiness = (user) => hasPermission(user && user.permissions, 'driver_readiness.read');
export const canCutTrips = (user) => hasPermission(user && user.permissions, 'trip.cut');
export const canReadConduct = (user) => hasPermission(user && user.permissions, 'conduct.read');
export const canWriteConduct = (user) => hasPermission(user && user.permissions, 'conduct.write');
// สถานะจัดรถ: the backend decides which factories (Operation only its own, its head all).
export const canReadArrangeStatus = (user) => hasPermission(user && user.permissions, 'arrange_status.read');
// ตารางเทียบจำนวนเที่ยว: the backend decides which factories (Operation only its own).
export const canCompareTrips = (user) => hasPermission(user && user.permissions, 'trip_compare.read');
export const canSubmitTripCompare = (user) => hasPermission(user && user.permissions, 'trip_compare.submit');
export const canReadFuel = (user) => hasPermission(user && user.permissions, 'fuel.read');
export const canWriteFuel = (user) => hasPermission(user && user.permissions, 'fuel.write');

// ใบเบิกเงิน: every office role; the backend decides who sees and does what on each request.
export const canUsePaymentRequests = (user) => hasPermission(user && user.permissions, 'payment_request.use');
// Spending dashboard: Managing Director and the Account users they allow. Budgets: director only.
export const canUsePaymentDashboard = (user) => hasPermission(user && user.permissions, 'payment_dashboard.use');
export const canSetPaymentBudgets = (user) => hasPermission(user && user.permissions, 'payment_budget.write');
// Bank accounts of vehicle owners: Account edits, Managing Director reads.
export const canReadPayees = (user) => hasPermission(user && user.permissions, 'payee.read');
export const canWritePayees = (user) => hasPermission(user && user.permissions, 'payee.write');
// ID card copies and bank book pages
export const canReadPayeeDocuments = (user) => hasPermission(user && user.permissions, 'payee.document.read');
export const canWritePayeeDocuments = (user) => hasPermission(user && user.permissions, 'payee.document.write');

export const canReadArchive = (user) => (
  hasPermission(user && user.permissions, ARCHIVE_READ_PERMISSION)
);
export const canRestoreArchive = (user) => (
  hasPermission(user && user.permissions, ARCHIVE_RESTORE_PERMISSION)
);
export const canReadResignReason = (user) => (
  hasPermission(user && user.permissions, ARCHIVE_REASON_READ_PERMISSION)
);
