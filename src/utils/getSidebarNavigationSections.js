import departmentModuleSections from 'src/config/navigation/departmentModules';

export const MY_WORK_ID = 'my-work';

// Layout only: which items a user may open is decided by resolveVisibleMenus.
const SECTION_OF_ITEM = {
  'my-kpi': MY_WORK_ID,
  'kpi-evaluation': MY_WORK_ID,
  'kpi-criteria': 'hr-ga',
  'employee-checkin': 'hr-ga',
  'resigned-employees': 'hr-ga',
  'deleted-vehicles': 'hr-ga'
};

const SECTION_OF_ROLE = {
  Account: 'account',
  Admin: 'hr-ga',
  AdminHR: 'hr-ga',
  Operation: 'operation-control',
  Maintenance: 'maintenance',
  Safety: 'safety',
  'Managing Director': 'managing-director'
};

/** Open at first: my work and the own department, so their badges show. */
export const isOpenByDefault = (sectionId, role) => (
  sectionId === MY_WORK_ID || sectionId === SECTION_OF_ROLE[role]
);

/** The visible sections in sidebar order: my work, own department, master data, then others. */
export default function getSidebarNavigationSections(visibleSections, role) {
  const sectionOf = (item, section) => {
    if (section.id === 'notifications') return MY_WORK_ID;
    // in the own department; Marketing and AdminIT have no section of their own
    if (item.id === 'payment-request') return SECTION_OF_ROLE[role] || MY_WORK_ID;
    if (item.id === 'trip-compare') return SECTION_OF_ROLE[role] || section.id;
    return SECTION_OF_ITEM[item.id] || section.id;
  };
  const items = {};
  visibleSections.forEach((section) => section.items.forEach((item) => {
    const id = sectionOf(item, section);
    items[id] = (items[id] || []).concat(item);
  }));

  const titles = { [MY_WORK_ID]: 'NOTIFICATION' };
  // department titles too: a moved item can be the only one in its section
  departmentModuleSections.concat(visibleSections)
    .forEach(({ id, title }) => { titles[id] = title; });
  const first = [MY_WORK_ID, SECTION_OF_ROLE[role], 'master-data'];
  return first.concat(Object.keys(items).filter((id) => !first.includes(id)))
    .filter((id) => items[id] && id !== 'document-services') // hidden on purpose, its routes stay
    .map((id) => ({ id, title: titles[id], items: items[id] }));
}
