import { lazy } from 'react';
import VehiclePermissionGuard from 'src/components/VehiclePermissionGuard';

const isDevelopment = process.env.NODE_ENV === 'development';
const VehicleInspectionHome = isDevelopment
  ? lazy(() => import('./FactoryInspectionWorkflowPreviewView'))
  : lazy(() => import('./FactoryInspectionView'));

const vehicleInspectionRoutes = [
  {
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection',
    component: VehicleInspectionHome
  },
  {
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection/history',
    component: lazy(() => import('./InspectionHistoryView'))
  },
  {
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection/history/cycles/:cycleId/factories/:factoryId',
    component: lazy(() => import('./InspectionFactoryView'))
  },
  {
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection/history/:inspectionId',
    component: lazy(() => import('./InspectionDetailView'))
  },
  {
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection/documents',
    component: lazy(() => import('./DocumentManagementView'))
  }
];

// Synthetic UI preview is temporary and available only in development.
if (isDevelopment) {
  vehicleInspectionRoutes.push({
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection/lookup',
    component: lazy(() => import('./FactoryInspectionView'))
  });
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
