import menuVisibilityPolicy from 'src/config/navigation/menuVisibilityPolicy';
import { canReadTrips } from './permissions';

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
  const tripAccess = !profileLoading && canReadTrips(user);
  const sourceSections = sections.map((section) => ({
    ...section,
    items: section.items.filter((item) => item.id !== 'trip-management' || tripAccess)
  }));
  const role = !profileLoading && user && hasValidRole(user.role) ? user.role : null;
  const position = !profileLoading && user && typeof user.posit === 'string' ? user.posit : null;
  if (role && menuVisibilityPolicy.systemAdministratorRoles.includes(role)) {
    return sourceSections.map((section) => ({ ...section, items: section.items.slice() }));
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

    const tripItem = section.items.find((item) => item.id === 'trip-management');
    if (tripItem && tripAccess && !visibleSection) {
      visibleSection = { ...section, items: [tripItem] };
    }
    if (visibleSection) visibleSections.push(visibleSection);
    return visibleSections;
  }, []);
}
