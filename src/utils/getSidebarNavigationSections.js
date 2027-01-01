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

// ใบเบิกเงิน closes each of these; AdminIT has it in all of them
const PAYMENT_REQUEST_SECTIONS = ['account', 'maintenance', 'hr-ga', 'operation-control', 'safety'];

/** Open at first: my work and the own department, so their badges show. */
export const isOpenByDefault = (sectionId, role) => (
  sectionId === MY_WORK_ID || sectionId === SECTION_OF_ROLE[role]
);

/** The visible sections in sidebar order: my work, own department, master data, then others. */
export default function getSidebarNavigationSections(visibleSections, role) {
  const sectionOf = (item, section) => {
    if (section.id === 'notifications') return MY_WORK_ID;
    return SECTION_OF_ITEM[item.id] || section.id;
  };
  const items = {};
  const add = (item, id) => { items[id] = (items[id] || []).concat(item); };
  const placedLast = {
    // user decision 2027-01-01: the director's own section instead of OPERATION CONTROL
    ...(role === 'Managing Director' && { 'arrange-status': ['managing-director'] }),
    ...(role === 'AdminIT' && { 'arrange-status': ['operation-control', 'managing-director'] }),
    // in the own department; Marketing has no section of its own
    'payment-request': role === 'AdminIT'
      ? PAYMENT_REQUEST_SECTIONS
      : [SECTION_OF_ROLE[role] || MY_WORK_ID]
  };
  const all = visibleSections.flatMap((section) => (
    section.items.map((item) => ({ item, section }))
  ));
  all.filter(({ item }) => !placedLast[item.id])
    .forEach(({ item, section }) => add(item, sectionOf(item, section)));
  Object.keys(placedLast).forEach((itemId) => {
    const found = all.find(({ item }) => item.id === itemId);
    if (found) placedLast[itemId].forEach((id) => add(found.item, id));
  });

  const titles = { [MY_WORK_ID]: 'NOTIFICATION' };
  // department titles too: a moved item can be the only one in its section
  departmentModuleSections.concat(visibleSections)
    .forEach(({ id, title }) => { titles[id] = title; });
  const first = [MY_WORK_ID, SECTION_OF_ROLE[role], 'master-data'];
  // user decision 2027-01-02: the director sees only these three; other pages open by URL
  const others = role === 'Managing Director' ? [] : Object.keys(items).filter((id) => !first.includes(id));
  return first.concat(others)
    .filter((id) => items[id] && id !== 'document-services') // hidden on purpose, its routes stay
    .map((id) => ({ id, title: titles[id], items: items[id] }));
}
