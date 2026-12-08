/* global describe, expect, it */
import sharedModuleSections from 'src/config/navigation/sharedModules';
import departmentModuleSections from 'src/config/navigation/departmentModules';
import menuVisibilityPolicy, { KNOWN_OFFICE_ROLES } from 'src/config/navigation/menuVisibilityPolicy';
import resolveVisibleMenus from './resolveVisibleMenus';

const allSections = sharedModuleSections.concat(departmentModuleSections);
const departmentSections = departmentModuleSections.map(({ id }) => id);

describe('resolveVisibleMenus', () => {
  it('maps each known Role to only its approved Department section', () => {
    const expectedSections = {
      Account: [],
      Operation: ['operation-control'],
      Marketing: [],
      Maintenance: ['maintenance'],
      Admin: ['hr-ga'],
      AdminHR: ['hr-ga'],
      'Managing Director': ['managing-director'],
      Safety: ['safety']
    };

    Object.keys(expectedSections).forEach((role) => {
      const visible = resolveVisibleMenus(allSections, { role, posit: 'Staff' });
      expect(visible.filter(({ id }) => departmentSections.includes(id)).map(({ id }) => id))
        .toEqual(expectedSections[role]);
    });
  });

  it('shows shared office menus while limiting KPI navigation to My KPI', () => {
    const visible = resolveVisibleMenus(allSections, { role: 'AdminHR', posit: 'Manager' });
    const shared = visible.filter(({ id }) => menuVisibilityPolicy.sharedSections[id]);

    expect(shared.map(({ id }) => id)).toEqual([
      'master-data',
      'document-services',
      'kpi-management'
    ]);
    expect(shared.find(({ id }) => id === 'kpi-management').items.map(({ id }) => id))
      .toEqual(['my-kpi']);
  });

  it('gives an authenticated AdminIT profile every current section and item, regardless of position', () => {
    ['Staff', 'Unknown Position', undefined].forEach((posit) => {
      const visible = resolveVisibleMenus(allSections, { role: 'AdminIT', posit });
      expect(visible.map(({ id }) => id)).toEqual(allSections.map(({ id }) => id));
      expect(visible.reduce((count, section) => count + section.items.length, 0)).toBe(17);
      expect(visible).toHaveLength(8);
      expect(visible.find(({ id }) => id === 'kpi-management').items.map(({ id }) => id))
        .toEqual(['my-kpi', 'kpi-evaluation', 'kpi-criteria']);
    });
  });

  it('automatically exposes future sections and items to AdminIT from navigation configuration', () => {
    const sections = allSections.concat({
      id: 'future-module',
      title: 'FUTURE MODULE',
      items: [{ id: 'future-item', path: '/app/future/item' }]
    });
    sections[0] = {
      ...sections[0],
      items: sections[0].items.concat({ id: 'future-master-item', path: '/app/master-data/future' })
    };
    const original = JSON.stringify(sections);

    const visible = resolveVisibleMenus(sections, { role: 'AdminIT', posit: 'Staff' });

    expect(visible).toHaveLength(9);
    expect(visible[0].items[visible[0].items.length - 1].id).toBe('future-master-item');
    expect(visible[visible.length - 1].items[0].id).toBe('future-item');
    expect(JSON.stringify(sections)).toBe(original);
  });

  it.each([null, {}, { role: '' }, { role: '   ' }, { role: 5 }, { role: 'Unknown' }])(
    'does not grant Master Data or Department navigation for an unknown or malformed profile',
    (user) => {
      const visible = resolveVisibleMenus(allSections, user);
      expect(visible.map(({ id }) => id)).toEqual(['document-services', 'kpi-management']);
      expect(visible.find(({ id }) => id === 'kpi-management').items.map(({ id }) => id))
        .toEqual(['my-kpi']);
    }
  );

  it('hides Department and role-dependent sections while profile is loading', () => {
    const visible = resolveVisibleMenus(
      allSections,
      { role: 'Operation', posit: 'Manager' },
      { profileLoading: true }
    );

    expect(visible.map(({ id }) => id)).toEqual(['document-services', 'kpi-management']);

    const loadingAdmin = resolveVisibleMenus(
      allSections,
      { role: 'AdminIT', posit: 'Staff' },
      { profileLoading: true }
    );
    expect(loadingAdmin.map(({ id }) => id)).toEqual(['document-services', 'kpi-management']);
  });

  it('does not apply unapproved position restrictions to current menu entries', () => {
    const forMissingPosition = resolveVisibleMenus(allSections, { role: 'Operation' });
    const forKnownPosition = resolveVisibleMenus(allSections, { role: 'Operation', posit: 'Staff' });

    expect(forMissingPosition.find(({ id }) => id === 'operation-control').items)
      .toEqual(forKnownPosition.find(({ id }) => id === 'operation-control').items);
  });

  it('supports optional exact position rules and removes sections with no visible entries', () => {
    const sections = [
      {
        id: 'document-services',
        title: 'DOCUMENT SERVICES',
        items: [
          { id: 'all-positions' },
          { id: 'manager-only', allowedPositions: ['Manager'] }
        ]
      },
      {
        id: 'operation-control',
        title: 'OPERATION CONTROL',
        items: [
          { id: 'staff-only', allowedPositions: ['Staff'] },
          { id: 'malformed-rule', allowedPositions: 'Manager' }
        ]
      }
    ];

    expect(resolveVisibleMenus(sections, { role: 'Operation', posit: 'Manager' })[0].items)
      .toEqual([{ id: 'all-positions' }, { id: 'manager-only', allowedPositions: ['Manager'] }]);
    expect(resolveVisibleMenus(sections, { role: 'Operation', posit: 'Manager' }))
      .toHaveLength(1);
    expect(resolveVisibleMenus(sections, { role: 'Operation', posit: 'Staff' })[1].items)
      .toEqual([{ id: 'staff-only', allowedPositions: ['Staff'] }]);
    expect(resolveVisibleMenus(sections, { role: 'Operation' })[0].items)
      .toEqual([{ id: 'all-positions' }]);
    expect(resolveVisibleMenus(sections, { role: 'Operation' })[1]).toBeUndefined();
  });

  it('preserves ordering and does not mutate navigation configuration', () => {
    const original = JSON.stringify(allSections);
    const visible = resolveVisibleMenus(allSections, { role: 'Admin', posit: 'Staff' });

    expect(visible.map(({ id }) => id)).toEqual([
      'master-data', 'document-services', 'kpi-management', 'hr-ga'
    ]);
    expect(JSON.stringify(allSections)).toBe(original);
    expect(KNOWN_OFFICE_ROLES).toHaveLength(9);

    const adminVisible = resolveVisibleMenus(allSections, { role: 'AdminIT' });
    expect(JSON.stringify(allSections)).toBe(original);
    expect(adminVisible[0].items).not.toBe(allSections[0].items);
  });
});
