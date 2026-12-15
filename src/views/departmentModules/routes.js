import React, { lazy } from 'react';
import { departmentModuleItems } from 'src/config/navigation/departmentModules';

const ModulePlaceholderPage = lazy(() => import('src/views/sharedModules/ModulePlaceholderPage'));

// Modules that already have a real page; every other entry stays a placeholder.
const modulePages = {
  booking: lazy(() => import('src/views/departmentModules/BookingView')),
  'op-access': lazy(() => import('src/views/departmentModules/OpAccessView')),
  'trip-management': lazy(() => import('src/views/departmentModules/TripManagementView')),
  'trip-summary': lazy(() => import('src/views/departmentModules/TripSummaryView'))
};

// Vehicle Inspection has its own routes (src/views/vehicleInspection/routes.js) at the same path.
const departmentModuleRoutes = departmentModuleItems.filter((module) => module.id !== 'vehicle-inspection').map((module) => {
  const ModulePage = modulePages[module.id] || ModulePlaceholderPage;
  return {
    exact: true,
    path: module.path,
    component: (props) => <ModulePage {...props} module={module} />,
    moduleId: module.id
  };
});

export default departmentModuleRoutes;
