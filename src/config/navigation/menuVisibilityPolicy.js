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
    'master-data': { allowedRoles: KNOWN_OFFICE_ROLES },
    'document-services': { includeAllItems: true },
    'kpi-management': { allowedMenuIds: ['my-kpi'] }
  },
  departmentSectionsByRole: {
    Account: [],
    Operation: ['operation-control'],
    Marketing: [],
    Maintenance: ['maintenance'],
    Admin: ['hr-ga'],
    AdminHR: ['hr-ga'],
    'Managing Director': ['managing-director'],
    Safety: ['safety']
  }
};

export default menuVisibilityPolicy;
