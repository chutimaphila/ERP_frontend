import { lazy } from 'react';
import VehiclePermissionGuard from 'src/components/VehiclePermissionGuard';

const isDevelopment = process.env.NODE_ENV === 'development';
const InspectionEntryEditView = lazy(() => import('./InspectionEntryEditView'));
// Plans (mobile-first day list) are the home; the workflow starts from a plan day or history.
const VehicleInspectionHome = lazy(() => import('./InspectionPlansView'));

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
    path: '/app/vehicle-inspection/plans/:planId',
    component: lazy(() => import('./InspectionPlanView'))
  },
  {
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection/rounds/:roundId/inspect',
    component: lazy(() => import('./InspectionStartView'))
  },
  {
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection/registrations',
    component: lazy(() => import('./RegistrationsView'))
  },
  {
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection/registrations/:registrationId',
    component: lazy(() => import('./RegistrationView'))
  },
  {
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection/corrections',
    component: lazy(() => import('./InspectionCorrectionsView'))
  },
  {
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection/daily-checks',
    component: lazy(() => import('./DailyCheckReportView'))
  },
  {
    // opens the re-check window of one vehicle (any entry id of it)
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection/corrections/:inspectionId',
    component: lazy(() => import('./InspectionCorrectionsView'))
  },
  {
    // open to every signed-in role (the /app AuthGuard); it lists only the user's own inboxes
    exact: true,
    path: '/app/notifications',
    component: lazy(() => import('./NotificationCenterView'))
  },
  {
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/notifications/vehicle-registrations',
    component: lazy(() => import('./RegistrationsView').then((m) => ({ default: m.HrRegistrationInboxView })))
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
    path: '/app/notifications/vehicle-corrections',
    component: lazy(() => import('./CorrectionNoticeView'))
  },
  {
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection/history',
    component: lazy(() => import('./InspectionRecordsView'))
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
    path: '/app/vehicle-inspection/history/factories/:code/rounds/:roundId',
    component: lazy(() => import('./InspectionFactoryHistoryView'))
  },
  {
    exact: true,
    guard: VehiclePermissionGuard,
    path: '/app/vehicle-inspection/history/:inspectionId/edit',
    component: InspectionEntryEditView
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
