export default function getSidebarNavigationSections(sharedSections = [], departmentSections = []) {
  return sharedSections
    .filter((section) => section && section.id !== 'document-services')
    .concat(departmentSections);
}
