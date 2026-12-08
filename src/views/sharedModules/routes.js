import React, { lazy } from 'react';
import { sharedModuleItems } from 'src/config/navigation/sharedModules';

const ModulePlaceholderPage = lazy(() => import('./ModulePlaceholderPage'));

const sharedModuleRoutes = sharedModuleItems
  .filter((module) => module.id !== 'driver-information')
  .map((module) => ({
    exact: true,
    path: module.path,
    component: (props) => <ModulePlaceholderPage {...props} module={module} />,
    moduleId: module.id
  }));

export default sharedModuleRoutes;
