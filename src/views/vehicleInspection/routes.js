import { lazy } from 'react';
import VehiclePermissionGuard from 'src/components/VehiclePermissionGuard';

const vehicleInspectionRoutes = [
  {
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection',
    component: lazy(() => import('./FactoryInspectionView'))
  }
];

// Synthetic UI preview is temporary and available only in development.
if (process.env.NODE_ENV === 'development') {
  vehicleInspectionRoutes.push({
    exact: true,
    path: '/app/vehicle-inspection/preview',
    component: lazy(() => import('./FactoryInspectionPreviewView'))
  });
  vehicleInspectionRoutes.push({
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection/workflow-preview',
    component: lazy(() => import('./FactoryInspectionWorkflowPreviewView'))
  });
}

export default vehicleInspectionRoutes;
