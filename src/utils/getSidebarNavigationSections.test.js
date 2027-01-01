/* global describe, expect, it */
import checkinModuleSections from 'src/config/navigation/checkinModules';
import departmentModuleSections from 'src/config/navigation/departmentModules';
import notificationModuleSections from 'src/config/navigation/notificationModules';
import sharedModuleSections, { sharedModuleItems } from 'src/config/navigation/sharedModules';
import { KNOWN_OFFICE_ROLES } from 'src/config/navigation/menuVisibilityPolicy';
import getSidebarNavigationSections from './getSidebarNavigationSections';
import resolveVisibleMenus from './resolveVisibleMenus';

const ALL = notificationModuleSections.concat(
  departmentModuleSections, checkinModuleSections, sharedModuleSections
);
const sidebar = (role, permissions = []) => getSidebarNavigationSections(
  resolveVisibleMenus(ALL, { role, permissions }), role
);
const ids = (sections) => sections.map(({ id }) => id);
const itemsOf = (sections, sectionId) => (
  (sections.find(({ id }) => id === sectionId) || { items: [] }).items.map(({ id }) => id)
);

describe('sidebar layout', () => {
  it('starts with my work, then the own department, then master data', () => {
    expect(ids(sidebar('Operation', ['trip.read', 'payment_request.use']))).toEqual(['my-work', 'operation-control', 'master-data']);
    expect(ids(sidebar('AdminHR', ['fuel.read', 'archive.read', 'vehicle_inspection.read'])))
      .toEqual(['my-work', 'hr-ga', 'master-data', 'maintenance']);
    // the director: these three only, whatever else the permissions allow
    expect(ids(sidebar('Managing Director', ['op_access.manage', 'fuel.read', 'trip.read', 'archive.read', 'payee.read', 'vehicle_inspection.read'])))
      .toEqual(['my-work', 'managing-director', 'master-data']);
    expect(ids(sidebar('Marketing'))).toEqual(['my-work', 'master-data']);
  });

  it('puts ใบเบิกเงิน in the own department, in my work for roles without a section', () => {
    const expected = {
      Account: ['account', 'ACCOUNT'],
      Admin: ['hr-ga', 'HR & GA'],
      AdminHR: ['hr-ga', 'HR & GA'],
      Operation: ['operation-control', 'OPERATION CONTROL'],
      Maintenance: ['maintenance', 'MAINTENANCE'],
      Safety: ['safety', 'SAFETY'],
      'Managing Director': ['managing-director', 'MANAGING DIRECTOR'],
      Marketing: ['my-work', 'NOTIFICATION']
    };
    KNOWN_OFFICE_ROLES.filter((role) => role !== 'AdminIT').forEach((role) => {
      const holders = sidebar(role, ['payment_request.use'])
        .filter(({ items }) => items.some(({ id }) => id === 'payment-request'));
      expect(holders.map(({ id, title }) => [id, title])).toEqual([expected[role]]);
    });
  });

  it('ends the five department sections with ใบเบิกเงิน', () => {
    const last = (sections, id) => itemsOf(sections, id).slice(-1)[0];
    const own = {
      Account: 'account', AdminHR: 'hr-ga', Operation: 'operation-control', Maintenance: 'maintenance', Safety: 'safety'
    };
    const permissions = ['payment_request.use', 'payee.read', 'fuel.read', 'archive.read', 'checkin.use', 'trip.read', 'arrange_status.read', 'vehicle_inspection.read', 'vehicle_inspection.write'];
    Object.keys(own).forEach((role) => expect(last(sidebar(role, permissions), own[role])).toBe('payment-request'));
    const adminIt = sidebar('AdminIT', permissions);
    Object.values(own).forEach((id) => expect(last(adminIt, id)).toBe('payment-request'));
    expect(itemsOf(adminIt, 'my-work')).not.toContain('payment-request');
    expect(itemsOf(adminIt, 'managing-director')).not.toContain('payment-request');
  });

  it('puts สถานะจัดรถ in MANAGING DIRECTOR for the director, in OPERATION CONTROL for Operation', () => {
    const sectionsOf = (role) => sidebar(role, ['arrange_status.read'])
      .filter(({ items }) => items.some(({ id }) => id === 'arrange-status')).map(({ id }) => id);
    expect(['Managing Director', 'Operation', 'AdminIT'].map(sectionsOf))
      .toEqual([['managing-director'], ['operation-control'], ['operation-control', 'managing-director']]);
  });

  it('puts ตารางเทียบจำนวนเที่ยว in ACCOUNT, for Account and AdminIT only', () => {
    const sectionOf = (role) => sidebar(role, ['trip_compare.read'])
      .filter(({ items }) => items.some(({ id }) => id === 'trip-compare')).map(({ id }) => id);
    expect(['Account', 'Operation', 'Managing Director', 'AdminIT'].map(sectionOf))
      .toEqual([['account'], [], [], ['account']]);
  });

  it('gathers the HR & GA work and titles the section without any of its own items', () => {
    const sections = sidebar('AdminHR', ['archive.read', 'checkin.use']);
    expect(sections[1]).toMatchObject({ id: 'hr-ga', title: 'HR & GA' });
    expect(itemsOf(sections, 'hr-ga')).toEqual(['employee-checkin', 'resigned-employees', 'deleted-vehicles']);
    expect(itemsOf(sections, 'master-data')).toEqual(['driver-information', 'vehicle-information']);
  });

  it('keeps every visible item, except DOCUMENT SERVICES', () => {
    const visible = resolveVisibleMenus(ALL, { role: 'AdminIT', permissions: ['payment_request.use', 'archive.read'] });
    const shown = getSidebarNavigationSections(visible, 'AdminIT').flatMap(({ items }) => items.map(({ id }) => id));
    const expected = visible.filter(({ id }) => id !== 'document-services')
      .flatMap(({ items }) => items.map(({ id }) => id));
    expect([...new Set(shown)].sort()).toEqual(expected.sort());
    expect(sharedModuleItems.map(({ id }) => id)).toContain('document-center'); // its route stays
  });

  it('shows nothing without a profile', () => {
    expect(getSidebarNavigationSections(resolveVisibleMenus(ALL, null), undefined)).toEqual([]);
  });
});
