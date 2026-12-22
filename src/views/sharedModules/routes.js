import React, { lazy } from 'react';
import { sharedModuleItems } from 'src/config/navigation/sharedModules';

const ModulePlaceholderPage = lazy(() => import('./ModulePlaceholderPage'));

const sharedModuleRoutes = sharedModuleItems
  .filter((module) => ![
    'employee-information', 'driver-information', 'vehicle-information',
    'resigned-employees', 'deleted-vehicles'
  ].includes(module.id))
  .map((module) => ({
    exact: true,
    path: module.path,
    component: (props) => <ModulePlaceholderPage {...props} module={module} />,
    moduleId: module.id
  }));

export default sharedModuleRoutes;
