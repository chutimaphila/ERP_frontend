import React, { lazy } from 'react';
import { departmentModuleItems } from 'src/config/navigation/departmentModules';

const ModulePlaceholderPage = lazy(() => import('src/views/sharedModules/ModulePlaceholderPage'));

const departmentModuleRoutes = departmentModuleItems.map((module) => ({
  exact: true,
  path: module.path,
  component: (props) => <ModulePlaceholderPage {...props} module={module} />,
  moduleId: module.id
}));

export default departmentModuleRoutes;
