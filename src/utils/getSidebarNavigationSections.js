export default function getSidebarNavigationSections(sharedSections = [], departmentSections = [], includeDocuments = false) {
  return sharedSections
    .filter((section) => section && (includeDocuments || section.id !== 'document-services'))
    .concat(departmentSections);
}
