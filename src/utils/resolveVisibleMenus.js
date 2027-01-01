import menuVisibilityPolicy from 'src/config/navigation/menuVisibilityPolicy';
import {
  canAcknowledgeVehicleInspection, canCompareTrips, canManageOpAccess,
  canReadArchive, canReadArrangeStatus,
  canReadConduct, canReadDriverReadiness,
  canReadEmployeeInformation, canReadFuel, canReadPayees,
  canReadTrips, canReadVehicleInspection,
  canReceiveVehicleRegistration, canSetPaymentBudgets, canUseCheckin, canUsePaymentDashboard,
  canUsePaymentRequests, canWriteVehicleInspection
} from './permissions';

function hasValidRole(role) {
  return typeof role === 'string' && role.length > 0 && role.trim() === role;
}

function isPositionAllowed(item, position) {
  if (!Object.prototype.hasOwnProperty.call(item, 'allowedPositions')) return true;
  if (!Array.isArray(item.allowedPositions) || item.allowedPositions.length === 0) return false;
  return typeof position === 'string' && item.allowedPositions.includes(position);
}

function resolveSharedSection(section, role, position) {
  const sectionPolicy = menuVisibilityPolicy.sharedSections[section.id];
  if (!sectionPolicy) return null;

  if (sectionPolicy.allowedRoles && !sectionPolicy.allowedRoles.includes(role)) return null;

  const items = section.items.filter((item) => {
    const menuAllowed = sectionPolicy.includeAllItems
      || !sectionPolicy.allowedMenuIds
      || sectionPolicy.allowedMenuIds.includes(item.id);
    return menuAllowed && isPositionAllowed(item, position);
  });

  return items.length ? { ...section, items } : null;
}

export default function resolveVisibleMenus(
  sections,
  user,
  { profileLoading = false } = {}
) {
  // Items shown by permission alone, even when the user's role has no menu section.
  // Operation only acknowledges plan notices (notification menu); it skips Maintenance pages.
  const maintenanceViewer = canReadVehicleInspection(user)
    && (canWriteVehicleInspection(user) || !canAcknowledgeVehicleInspection(user));
  const permissionGated = {
    'employee-information': !profileLoading && canReadEmployeeInformation(user),
    'payment-request': !profileLoading && canUsePaymentRequests(user),
    // the Managing Directors (and AdminIT on the local site), who are the ones holding budgets
    'payment-approval': !profileLoading && canUsePaymentRequests(user) && canSetPaymentBudgets(user),
    payees: !profileLoading && canReadPayees(user),
    // the same dashboard: in the director's section with budgets, in ACCOUNT without them
    'spending-summary': !profileLoading && canUsePaymentDashboard(user) && !canSetPaymentBudgets(user),
    'executive-dashboards': !profileLoading && canSetPaymentBudgets(user),
    // not for Account (user decision 2026-12-29): its menu is จัดการบัตรน้ำมัน in ACCOUNT
    'fuel-management': !profileLoading && canReadFuel(user) && user.role !== 'Account',
    // ACCOUNT's own way to the cards; the other fuel.read roles have จัดการน้ำมัน
    'fuel-cards': !profileLoading && canReadFuel(user) && ['Account', 'AdminIT'].includes(user.role),
    'arrange-status': !profileLoading && canReadArrangeStatus(user),
    'trip-management': !profileLoading && canReadTrips(user),
    'trip-summary': !profileLoading && canReadTrips(user),
    // the totals Operation sent to Account; the comparison itself is a tab of "สรุปเที่ยววิ่ง"
    'trip-compare': !profileLoading && canCompareTrips(user) && ['Account', 'AdminIT'].includes(user.role),
    'extra-links': !profileLoading && canReadTrips(user),
    'driver-readiness': !profileLoading && canReadDriverReadiness(user),
    'conduct-score': !profileLoading && canReadConduct(user),
    'op-access': !profileLoading && canManageOpAccess(user),
    'vehicle-inspection': !profileLoading && maintenanceViewer,
    'vehicle-inspection-history': !profileLoading && maintenanceViewer,
    'vehicle-inspection-corrections': !profileLoading && maintenanceViewer,
    'vehicle-inspection-daily-checks': !profileLoading && maintenanceViewer,
    'vehicle-inspection-registrations': !profileLoading
      && (canWriteVehicleInspection(user) || canReceiveVehicleRegistration(user)),
    'vehicle-inspection-plan-notice': !profileLoading && canAcknowledgeVehicleInspection(user),
    'vehicle-correction-notice': !profileLoading && canAcknowledgeVehicleInspection(user),
    'vehicle-registration-notice': !profileLoading && canReceiveVehicleRegistration(user),
    'notification-center': !profileLoading && Boolean(user),
    'employee-checkin': !profileLoading && canUseCheckin(user),
    'resigned-employees': !profileLoading && canReadArchive(user),
    'deleted-vehicles': !profileLoading && canReadArchive(user)
  };
  const isGated = (item) => Object.prototype.hasOwnProperty.call(permissionGated, item.id);
  const sourceSections = sections.map((section) => ({
    ...section,
    items: section.items.filter((item) => !isGated(item) || permissionGated[item.id])
  }));
  const role = !profileLoading && user && hasValidRole(user.role) ? user.role : null;
  const position = !profileLoading && user && typeof user.posit === 'string' ? user.posit : null;
  if (role && menuVisibilityPolicy.systemAdministratorRoles.includes(role)) {
    return sourceSections
      .filter((section) => section.items.length > 0)
      .map((section) => ({ ...section, items: section.items.slice() }));
  }

  const departmentSectionIds = role
    ? menuVisibilityPolicy.departmentSectionsByRole[role] || []
    : [];

  return sourceSections.reduce((visibleSections, section) => {
    let visibleSection = null;

    if (Object.prototype.hasOwnProperty.call(menuVisibilityPolicy.sharedSections, section.id)) {
      visibleSection = resolveSharedSection(section, role, position);
    } else if (!profileLoading && departmentSectionIds.includes(section.id)) {
      const items = section.items.filter((item) => isPositionAllowed(item, position));
      if (items.length) visibleSection = { ...section, items };
    }

    const roleItems = (role && (menuVisibilityPolicy.departmentItemsByRole || {})[role]) || {};
    const extraIds = roleItems[section.id] || [];
    const gatedItems = section.items.filter((item) => isGated(item) || extraIds.includes(item.id));
    if (gatedItems.length && !visibleSection) {
      visibleSection = { ...section, items: gatedItems };
    }
    if (visibleSection) visibleSections.push(visibleSection);
    return visibleSections;
  }, []);
}
