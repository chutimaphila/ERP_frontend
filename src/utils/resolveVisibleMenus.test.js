/* global describe, expect, it */
import sharedModuleSections from 'src/config/navigation/sharedModules';
import departmentModuleSections from 'src/config/navigation/departmentModules';
import notificationModuleSections from 'src/config/navigation/notificationModules';
import checkinModuleSections from 'src/config/navigation/checkinModules';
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
      Maintenance: [],
      Admin: [],
      AdminHR: [],
      'Managing Director': ['operation-control'],
      Safety: []
    };

    Object.keys(expectedSections).forEach((role) => {
      const visible = resolveVisibleMenus(allSections, { role, posit: 'Staff' });
      expect(visible.filter(({ id }) => departmentSections.includes(id)).map(({ id }) => id))
        .toEqual(expectedSections[role]);
    });
  });

  it('shows only the OP access item to a Managing Director who holds op_access.manage', () => {
    const withPermission = resolveVisibleMenus(allSections, { role: 'Managing Director', posit: 'Staff', permissions: ['op_access.manage'] });
    const section = withPermission.find(({ id }) => id === 'managing-director');
    expect(section.items.map(({ id }) => id)).toEqual(['op-access']);

    const without = resolveVisibleMenus(allSections, { role: 'Managing Director', posit: 'Staff', permissions: [] });
    expect(without.find(({ id }) => id === 'managing-director')).toBeUndefined();
  });

  it('shows the approval page to who approves payment requests, not to everyone who sends them', () => {
    const shows = (role, permissions) => resolveVisibleMenus(allSections, { role, posit: 'Staff', permissions })
      .some(({ items }) => items.some(({ id }) => id === 'payment-approval'));
    expect(shows('Managing Director', ['payment_request.use', 'payment_budget.write'])).toBe(true);
    expect(shows('Account', ['payment_request.use'])).toBe(false);
    expect(shows('AdminIT', ['payment_request.use'])).toBe(false); // Production
  });

  it('shows the booking item, not the whole OPERATION CONTROL section, to a Managing Director', () => {
    const items = (permissions) => resolveVisibleMenus(allSections, { role: 'Managing Director', posit: 'Staff', permissions })
      .find(({ id }) => id === 'operation-control').items.map(({ id }) => id);
    expect(items([])).toEqual(['booking']);
    expect(items(['trip.read'])).toEqual(['booking', 'trip-management', 'trip-summary', 'extra-links']);
    expect(items(['trip.read', 'conduct.read'])).toEqual(['booking', 'trip-management', 'trip-summary', 'extra-links', 'conduct-score']);
    expect(items(['trip.read', 'driver_readiness.read'])).toEqual(['booking', 'trip-management', 'trip-summary', 'extra-links', 'driver-readiness']);
  });

  it('shows only the driver and vehicle entries to office roles', () => {
    const visible = resolveVisibleMenus(allSections, { role: 'AdminHR', posit: 'Manager' });
    const shared = visible.filter(({ id }) => menuVisibilityPolicy.sharedSections[id]);

    expect(shared.map(({ id }) => id)).toEqual(['master-data']);
    expect(shared[0].items.map(({ id }) => id)).toEqual(['driver-information', 'vehicle-information']);
  });

  it('gives an authenticated AdminIT profile every current section and item, regardless of position', () => {
    ['Staff', 'Unknown Position', undefined].forEach((posit) => {
      const permissions = [
        'arrange_status.read', 'trip_compare.read', 'driver_readiness.read', 'trip.read', 'conduct.read', 'fuel.read', 'op_access.manage', 'vehicle_inspection.read',
        'vehicle_inspection.write', 'employee.read', 'archive.read',
        'payment_request.use', 'payment_dashboard.use', 'payment_budget.write', 'payee.read'
      ];
      const visible = resolveVisibleMenus(allSections, { role: 'AdminIT', posit, permissions });
      // the spending page of ACCOUNT is the dashboard for people without the budget right
      const notAdminIt = ['spending-summary', 'trip-compare']; // the latter is a tab of trip-summary
      expect(visible).toEqual(allSections.map((section) => ({
        ...section, items: section.items.filter(({ id }) => !notAdminIt.includes(id))
      })));
    });
  });

  it('shows fuel management to the roles holding fuel.read except Account, which has only the cards', () => {
    const ids = (role, permissions) => resolveVisibleMenus(allSections, { role, permissions })
      .flatMap((section) => section.items.map((item) => item.id));
    ['Account', 'Admin', 'AdminHR', 'Managing Director', 'AdminIT'].forEach((role) => {
      expect(ids(role, ['fuel.read']).includes('fuel-management')).toBe(role !== 'Account');
      expect(ids(role, [])).not.toContain('fuel-management');
      // the cards entry is ACCOUNT's own
      expect(ids(role, ['fuel.read']).includes('fuel-cards')).toBe(['Account', 'AdminIT'].includes(role));
      expect(ids(role, [])).not.toContain('fuel-cards');
    });
  });

  it('shows ใบเบิกเงิน under ACCOUNT to every role holding payment_request.use', () => {
    const account = (role, permissions) => resolveVisibleMenus(allSections, { role, permissions })
      .find(({ id }) => id === 'account');
    KNOWN_OFFICE_ROLES.forEach((role) => {
      expect(account(role, ['payment_request.use']).items.map(({ id }) => id)).toEqual(['payment-request']);
      expect(account(role, [])).toBeUndefined();
    });
  });

  it('shows the spending dashboard once: with budgets to the director, without to Account', () => {
    const ids = (role, permissions) => resolveVisibleMenus(allSections, { role, permissions })
      .flatMap((section) => section.items.map((item) => item.id));
    const dashboards = (role, permissions) => ids(role, permissions)
      .filter((id) => ['executive-dashboards', 'spending-summary'].includes(id));
    expect(dashboards('Managing Director', ['payment_dashboard.use', 'payment_budget.write']))
      .toEqual(['executive-dashboards']);
    expect(dashboards('Account', ['payment_dashboard.use'])).toEqual(['spending-summary']);
    expect(dashboards('Account', ['payment_request.use'])).toEqual([]);
  });

  it('shows ข้อมูลผู้รับเงิน only with payee.read', () => {
    const ids = (permissions) => resolveVisibleMenus(allSections, { role: 'Account', permissions })
      .flatMap((section) => section.items.map((item) => item.id));
    expect(ids(['payee.read'])).toContain('payees');
    expect(ids(['vehicle.read'])).not.toContain('payees');
  });

  it('shows Employee Information only with employee.read', () => {
    const ids = (permissions) => resolveVisibleMenus(allSections, { role: 'Managing Director', permissions })
      .flatMap((section) => section.items.map((item) => item.id));
    expect(ids(['employee.read'])).toContain('employee-information');
    expect(ids([])).not.toContain('employee-information');
  });

  it('shows the notification center to every role, and each inbox only with its permission', () => {
    const sections = notificationModuleSections.concat(allSections);
    const items = (user) => {
      const center = resolveVisibleMenus(sections, user).find(({ id }) => id === 'notifications');
      return center ? center.items.map(({ id }) => id) : [];
    };
    expect(items({ role: 'Account', permissions: [] })).toEqual(['notification-center']);
    expect(items({ role: 'Operation', permissions: ['vehicle_inspection.acknowledge'] }))
      .toEqual(['notification-center', 'vehicle-inspection-plan-notice', 'vehicle-correction-notice']);
    expect(items({ role: 'AdminHR', permissions: ['vehicle_inspection.registration_receive'] }))
      .toEqual(['notification-center', 'vehicle-registration-notice']);
    expect(items(null)).toEqual([]);
  });

  it('shows employee check-in to any role holding checkin.use', () => {
    const sections = checkinModuleSections.concat(allSections);
    const items = (user) => {
      const section = resolveVisibleMenus(sections, user).find(({ id }) => id === 'checkin');
      return section ? section.items.map(({ id }) => id) : [];
    };
    expect(items({ role: 'Safety', permissions: ['checkin.use'] })).toEqual(['employee-checkin']);
    expect(items({ role: 'Account', permissions: [] })).toEqual([]);
    expect(items(null)).toEqual([]);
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

    // 10 sections minus ACCOUNT, MAINTENANCE and HR & GA: all their items are permission-gated and
    // this profile has no permissions, so the sections would render as empty headers
    expect(visible).toHaveLength(7);
    expect(visible.map(({ id }) => id)).not.toContain('maintenance');
    expect(visible[0].items[visible[0].items.length - 1].id).toBe('future-master-item');
    expect(visible[visible.length - 1].items[0].id).toBe('future-item');
    expect(JSON.stringify(sections)).toBe(original);
  });

  it.each([null, {}, { role: '' }, { role: '   ' }, { role: 5 }, { role: 'Unknown' }])(
    'does not grant Master Data or Department navigation for an unknown or malformed profile',
    (user) => {
      const visible = resolveVisibleMenus(allSections, user);
      expect(visible.map(({ id }) => id)).toEqual([]);
    }
  );

  it('hides Department and role-dependent sections while profile is loading', () => {
    const visible = resolveVisibleMenus(
      allSections,
      { role: 'Operation', posit: 'Manager' },
      { profileLoading: true }
    );

    expect(visible.map(({ id }) => id)).toEqual([]);

    const loadingAdmin = resolveVisibleMenus(
      allSections,
      { role: 'AdminIT', posit: 'Staff' },
      { profileLoading: true }
    );
    expect(loadingAdmin.map(({ id }) => id)).toEqual([]);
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

    expect(resolveVisibleMenus(sections, { role: 'Operation', posit: 'Manager' })).toEqual([]);
    expect(resolveVisibleMenus(sections, { role: 'Operation', posit: 'Staff' })[0].items)
      .toEqual([{ id: 'staff-only', allowedPositions: ['Staff'] }]);
    expect(resolveVisibleMenus(sections, { role: 'Operation' })).toEqual([]);
  });

  it('preserves ordering and does not mutate navigation configuration', () => {
    const original = JSON.stringify(allSections);
    const visible = resolveVisibleMenus(allSections, { role: 'Admin', posit: 'Staff' });

    expect(visible.map(({ id }) => id)).toEqual([
      'master-data'
    ]);
    expect(JSON.stringify(allSections)).toBe(original);
    expect(KNOWN_OFFICE_ROLES).toHaveLength(9);

    const adminVisible = resolveVisibleMenus(allSections, { role: 'AdminIT' });
    expect(JSON.stringify(allSections)).toBe(original);
    expect(adminVisible[0].items).not.toBe(allSections[0].items);
  });
});

it('gates trip navigation by permission independently of role', () => {
  const tripVisible = (user, id = 'trip-management') => resolveVisibleMenus(allSections, user)
    .some((section) => section.items.some((item) => item.id === id));
  expect(tripVisible({ role: 'Account', permissions: ['trip.read'] })).toBe(true);
  expect(tripVisible({ role: 'AdminIT', permissions: [] })).toBe(false);
  expect(tripVisible({ role: 'Operation', permissions: [] })).toBe(false);
  expect(tripVisible({ role: 'Account', permissions: ['trip.read'] }, 'trip-summary')).toBe(true);
  expect(tripVisible({ role: 'Operation', permissions: ['trip.read'] }, 'trip-summary')).toBe(true);
  expect(tripVisible({ role: 'Operation', permissions: [] }, 'trip-summary')).toBe(false);
  expect(tripVisible({ role: 'Operation', permissions: ['trip.read'] }, 'extra-links')).toBe(true);
  expect(tripVisible({ role: 'Operation', permissions: ['conduct.read'] }, 'extra-links')).toBe(false);
  expect(tripVisible({ role: 'Operation', permissions: ['driver_readiness.read'] }, 'driver-readiness')).toBe(true);
  expect(tripVisible({ role: 'Operation', permissions: ['trip.read'] }, 'driver-readiness')).toBe(false);
  expect(tripVisible({ role: 'Operation', permissions: ['conduct.read'] }, 'conduct-score')).toBe(true);
  expect(tripVisible({ role: 'Operation', permissions: ['trip.read'] }, 'conduct-score')).toBe(false);
  expect(tripVisible({ role: 'AdminIT', permissions: [] }, 'conduct-score')).toBe(false);
  expect(tripVisible({ role: 'Operation', posit: 'Assist Manager', permissions: ['arrange_status.read'] }, 'arrange-status')).toBe(true);
  expect(tripVisible({ role: 'Operation', posit: 'Staff', permissions: ['trip.read'] }, 'arrange-status')).toBe(false);
  expect(tripVisible({ role: 'AdminIT', permissions: ['trip.read'] }, 'arrange-status')).toBe(false);
  expect(tripVisible({ role: 'Account', permissions: ['trip_compare.read'] }, 'trip-compare')).toBe(true);
  expect(tripVisible({ role: 'Marketing', permissions: ['trip.read'] }, 'trip-compare')).toBe(false);
  // whoever opens สรุปเที่ยววิ่ง has it there as a tab
  expect(tripVisible({ role: 'Operation', permissions: ['trip.read', 'trip_compare.read'] }, 'trip-compare')).toBe(false);
  expect(tripVisible({ role: 'AdminIT', permissions: ['trip.read', 'trip_compare.read'] }, 'trip-compare')).toBe(false);
});

it('gates vehicle inspection navigation by vehicle_inspection.read, not vehicle.read', () => {
  const visible = (permissions) => resolveVisibleMenus(allSections, { role: 'Operation', permissions })
    .some((section) => section.items.some((item) => item.id === 'vehicle-inspection'));
  expect(visible(['vehicle_inspection.read'])).toBe(true);
  expect(visible(['vehicle.read'])).toBe(false);
});

it('shows the daily check report to Maintenance viewers, never to OP', () => {
  const visible = (user) => resolveVisibleMenus(allSections, user)
    .some((section) => section.items.some((item) => item.id === 'vehicle-inspection-daily-checks'));
  expect(visible({ role: 'Maintenance', permissions: ['vehicle_inspection.read', 'vehicle_inspection.write'] })).toBe(true);
  expect(visible({ role: 'Operation', permissions: ['vehicle_inspection.read', 'vehicle_inspection.acknowledge'] }))
    .toBe(false);
  expect(visible({ role: 'Account', permissions: [] })).toBe(false);
});
