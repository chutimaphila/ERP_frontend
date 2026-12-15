import React, { lazy } from 'react';
import PropTypes from 'prop-types';
import { Redirect } from 'react-router-dom';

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
    path: '/app/master-data/drivers',
    component: lazy(() => import('./DriverListView'))
  },
  {
    exact: true,
    path: '/app/master-data/drivers/new',
    component: lazy(() => import('./DriverCreateView'))
  },
  {
    exact: true,
    path: '/app/master-data/drivers/:code/edit',
    component: lazy(() => import('./DriverDetailView').then((module) => ({ default: module.DriverEditView })))
  },
  {
    exact: true,
    path: '/app/master-data/drivers/:code',
    component: lazy(() => import('./DriverDetailView'))
  }
];

export default sharedDataRoutes;
