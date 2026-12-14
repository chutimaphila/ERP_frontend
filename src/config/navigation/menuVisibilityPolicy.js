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
    'master-data': { allowedRoles: KNOWN_OFFICE_ROLES, allowedMenuIds: ['driver-information', 'vehicle-information'] }
  },
  departmentSectionsByRole: { Operation: ['operation-control'] }
};

export default menuVisibilityPolicy;
