export const KNOWN_OFFICE_ROLES = [
  'Account',
  'Operation',
  'Marketing',
  'Maintenance',
  'Admin',
  'AdminHR',
  'Managing Director',
  'Safety',
  'AdminIT'
];

const menuVisibilityPolicy = {
  systemAdministratorRoles: ['AdminIT'],
  sharedSections: {
    'master-data': { allowedRoles: KNOWN_OFFICE_ROLES, allowedMenuIds: ['employee-information', 'driver-information', 'vehicle-information', 'resigned-employees', 'deleted-vehicles'] }
  },
  departmentSectionsByRole: { Operation: ['operation-control'] },
  // Single items of a department section a role sees without the whole section.
  departmentItemsByRole: { 'Managing Director': { 'operation-control': ['booking'] } }
};

export default menuVisibilityPolicy;
