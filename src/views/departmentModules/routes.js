import React, { lazy } from 'react';
import { departmentModuleItems } from 'src/config/navigation/departmentModules';

const ModulePlaceholderPage = lazy(() => import('src/views/sharedModules/ModulePlaceholderPage'));

// Modules that already have a real page; every other entry stays a placeholder.
const FuelPage = lazy(() => import('src/views/departmentModules/FuelView'));
const modulePages = {
  'executive-dashboards': lazy(() => import('src/views/executiveDashboard')),
  'spending-summary': lazy(() => import('src/views/executiveDashboard')),
  'payment-request': lazy(() => import('src/views/paymentRequest/PaymentRequestListView')),
  'payment-approval': lazy(() => import('src/views/paymentRequest/PaymentApprovalView')),
  payees: lazy(() => import('src/views/departmentModules/PayeeView')),
  'fuel-management': FuelPage,
  'fuel-cards': FuelPage, // only its cards tab
  booking: lazy(() => import('src/views/departmentModules/BookingView')),
  'op-access': lazy(() => import('src/views/departmentModules/StaffAccessView')),
  'arrange-status': lazy(() => import('src/views/departmentModules/ArrangeStatusView')),
  'trip-management': lazy(() => import('src/views/departmentModules/TripManagementView')),
  'trip-summary': lazy(() => import('src/views/departmentModules/TripSummaryView')),
  'trip-compare': lazy(() => import('src/views/departmentModules/TripCompareView')),
  'extra-links': lazy(() => import('src/views/departmentModules/ExtraLinkView')),
  'driver-readiness': lazy(() => import('src/views/departmentModules/DriverReadinessView')),
  'conduct-score': lazy(() => import('src/views/departmentModules/ConductScoreView'))
};

// Vehicle Inspection items have their own routes (src/views/vehicleInspection/routes.js).
const departmentModuleRoutes = departmentModuleItems.filter((module) => !module.id.startsWith('vehicle-inspection')).map((module) => {
  const ModulePage = modulePages[module.id] || ModulePlaceholderPage;
  return {
    exact: true,
    path: module.path,
    component: (props) => <ModulePage {...props} module={module} />,
    moduleId: module.id
  };
});

export default departmentModuleRoutes;
