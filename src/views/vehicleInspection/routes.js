import { lazy } from 'react';

// Temporary authenticated preview for local UI review; never include it in production.
const vehicleInspectionRoutes = process.env.NODE_ENV === 'development'
  ? [{
    exact: true,
    path: '/app/vehicle-inspection/preview',
    component: lazy(() => import('./FactoryInspectionView'))
  }]
  : [];

export default vehicleInspectionRoutes;
