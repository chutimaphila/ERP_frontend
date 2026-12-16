import React, { lazy } from 'react';
import VehiclePermissionGuard from 'src/components/VehiclePermissionGuard';

const isDevelopment = process.env.NODE_ENV === 'development';
const InspectionEntryEditView = lazy(() => import('./InspectionEntryEditView'));
// Rounds and inspection workflow, persisted through the backend in every environment.
const VehicleInspectionHome = lazy(() => import('./FactoryInspectionWorkflowPreviewView'));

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
    path: '/app/vehicle-inspection/rounds/:roundId/plan',
    component: lazy(() => import('./InspectionPlanView'))
  },
  {
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/notifications/vehicle-inspection-plan',
    component: lazy(() => import('./PlanNoticeView'))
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
    path: '/app/vehicle-inspection/history/:inspectionId/edit',
    component: (props) => <InspectionEntryEditView {...props} mode="edit" />
  },
  {
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection/history/:inspectionId/correction',
    component: (props) => <InspectionEntryEditView {...props} mode="correction" />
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
