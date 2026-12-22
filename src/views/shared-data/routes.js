import React, { lazy } from 'react';
import PropTypes from 'prop-types';
import { Redirect } from 'react-router-dom';
import EmployeePermissionGuard from 'src/components/EmployeePermissionGuard';

const DriverListView = lazy(() => import('./DriverListView'));
const DriverDetailView = lazy(() => import('./DriverDetailView'));

// The company employee registry reuses the driver pages; employee.* permissions gate writes.
const EmployeeListView = () => <DriverListView registry="employee" />;
const EmployeeDetailView = () => <DriverDetailView registry="employee" />;
const DriverCreateView = lazy(() => import('./DriverCreateView'));
const ArchiveView = lazy(() => import('./ArchiveView'));
const ResignedEmployeesView = () => <ArchiveView kind="employees" />;
const DeletedVehiclesView = () => <ArchiveView kind="vehicles" />;
const EmployeeCreateView = () => <DriverCreateView registry="employee" />;

function LegacySafetyRedirect({ location }) {
  const destination = {
    pathname: '/app/master-data/drivers',
    search: location.search,
    hash: location.hash
  };
  return <Redirect to={destination} />;
}

LegacySafetyRedirect.propTypes = {
  location: PropTypes.shape({
    search: PropTypes.string,
    hash: PropTypes.string
  }).isRequired
};

function LegacyDriverDetailRedirect({ match, location }) {
  const destination = {
    pathname: `/app/master-data/drivers/${encodeURIComponent(match.params.code)}`,
    search: location.search,
    hash: location.hash
  };
  return <Redirect to={destination} />;
}

LegacyDriverDetailRedirect.propTypes = {
  match: PropTypes.shape({
    params: PropTypes.shape({ code: PropTypes.string.isRequired }).isRequired
  }).isRequired,
  location: PropTypes.shape({
    search: PropTypes.string,
    hash: PropTypes.string
  }).isRequired
};

function LegacyDriverListRedirect({ location }) {
  const destination = {
    pathname: '/app/master-data/drivers',
    search: location.search,
    hash: location.hash
  };
  return <Redirect to={destination} />;
}

LegacyDriverListRedirect.propTypes = {
  location: PropTypes.shape({
    search: PropTypes.string,
    hash: PropTypes.string
  }).isRequired
};

const sharedDataRoutes = [
  {
    exact: true,
    path: '/app/safety',
    component: LegacySafetyRedirect
  },
  {
    exact: true,
    path: '/app/safety/drivers/:code',
    component: LegacyDriverDetailRedirect
  },
  {
    exact: true,
    path: '/app/safety/drivers',
    component: LegacyDriverListRedirect
  },
  {
    exact: true,
    path: '/app/master-data/vehicles/new',
    component: lazy(() => import('./VehicleCreateView'))
  },
  {
    exact: true,
    path: '/app/master-data/vehicles/:id/edit',
    component: lazy(() => import('./VehicleEditView'))
  },
  {
    exact: true,
    path: '/app/master-data/vehicles/:id',
    component: lazy(() => import('./VehicleDetailView'))
  },
  {
    exact: true,
    path: '/app/master-data/vehicles',
    component: lazy(() => import('./VehicleListView'))
  },
  {
    exact: true,
    path: '/app/master-data/resigned-employees',
    component: ResignedEmployeesView
  },
  {
    exact: true,
    path: '/app/master-data/deleted-vehicles',
    component: DeletedVehiclesView
  },
  {
    exact: true,
    path: '/app/master-data/drivers',
    component: DriverListView
  },
  {
    exact: true,
    path: '/app/master-data/drivers/new',
    component: DriverCreateView
  },
  {
    exact: true,
    path: '/app/master-data/drivers/:code/edit',
    component: lazy(() => import('./DriverDetailView').then((module) => ({ default: module.DriverEditView })))
  },
  {
    exact: true,
    path: '/app/master-data/drivers/:code',
    component: DriverDetailView
  },
  {
    exact: true,
    path: '/app/master-data/employees',
    guard: EmployeePermissionGuard,
    component: EmployeeListView
  },
  {
    exact: true,
    path: '/app/master-data/employees/new',
    guard: EmployeePermissionGuard,
    component: EmployeeCreateView
  },
  {
    exact: true,
    path: '/app/master-data/employees/:code/edit',
    guard: EmployeePermissionGuard,
    component: lazy(() => import('./DriverDetailView').then((module) => ({ default: module.EmployeeEditView })))
  },
  {
    exact: true,
    path: '/app/master-data/employees/:code',
    guard: EmployeePermissionGuard,
    component: EmployeeDetailView
  }
];

export default sharedDataRoutes;
