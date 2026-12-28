export const MY_WORK_ID = 'my-work';

// Layout only: which items a user may open is decided by resolveVisibleMenus.
const SECTION_OF_ITEM = {
  'payment-request': MY_WORK_ID,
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

/** The visible sections in sidebar order: my work, own department, master data, then others. */
export default function getSidebarNavigationSections(visibleSections, role) {
  const sectionOf = (item, section) => {
    if (section.id === 'notifications') return MY_WORK_ID;
    // the Account department works on these requests, so there it belongs to the department
    if (item.id === 'payment-request' && role === 'Account') return section.id;
    return SECTION_OF_ITEM[item.id] || section.id;
  };
  const items = {};
  visibleSections.forEach((section) => section.items.forEach((item) => {
    const id = sectionOf(item, section);
    items[id] = (items[id] || []).concat(item);
  }));

  const titles = { [MY_WORK_ID]: 'งานของฉัน', 'hr-ga': 'HR & GA' };
  visibleSections.forEach(({ id, title }) => { titles[id] = title; });
  const first = [MY_WORK_ID, SECTION_OF_ROLE[role], 'master-data'];
  return first.concat(Object.keys(items).filter((id) => !first.includes(id)))
    .filter((id) => items[id] && id !== 'document-services') // hidden on purpose, its routes stay
    .map((id) => ({ id, title: titles[id], items: items[id] }));
}
