/* global describe, expect, it */
import sharedModuleSections, { sharedModuleItems } from 'src/config/navigation/sharedModules';
import menuVisibilityPolicy, { KNOWN_OFFICE_ROLES } from 'src/config/navigation/menuVisibilityPolicy';
import getSidebarNavigationSections from './getSidebarNavigationSections';
import resolveVisibleMenus from './resolveVisibleMenus';

describe('Driver privacy Sidebar navigation', () => {
  const sections = getSidebarNavigationSections(sharedModuleSections, []);

  it('removes DOCUMENT SERVICES from Sidebar sections for every office role, including AdminIT', () => {
    KNOWN_OFFICE_ROLES.forEach((role) => {
      const resolved = resolveVisibleMenus(sections, { role, permissions: [] });
      expect(resolved.some((section) => section.id === 'document-services')).toBe(false);
    });
    expect(menuVisibilityPolicy.systemAdministratorRoles).toContain('AdminIT');
  });

  it('preserves generated route registry entries and unrelated shared navigation', () => {
    expect(sharedModuleItems.map((item) => item.id)).toContain('document-center');
    expect(sharedModuleItems.map((item) => item.id)).toContain('e-signature');
    expect(sections.map((section) => section.id)).toEqual([
      'master-data', 'kpi-management'
    ]);
  });
});
