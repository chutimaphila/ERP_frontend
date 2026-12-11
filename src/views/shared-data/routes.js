import React, { lazy } from 'react';
import { Redirect } from 'react-router-dom';

const sharedDataRoutes = [
  {
    exact: true,
    path: '/app/safety',
    component: ({ location }) => (
      <Redirect to={{
        pathname: '/app/master-data/drivers',
        search: location.search,
        hash: location.hash
      }} />
    )
  },
  {
    exact: true,
    path: '/app/safety/drivers/:code',
    component: ({ match, location }) => (
      <Redirect to={{
        pathname: `/app/master-data/drivers/${encodeURIComponent(match.params.code)}`,
        search: location.search,
        hash: location.hash
      }} />
    )
  },
  {
    exact: true,
    path: '/app/safety/drivers',
    component: ({ location }) => (
      <Redirect to={{
        pathname: '/app/master-data/drivers',
        search: location.search,
        hash: location.hash
      }} />
    )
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
    path: '/app/master-data/drivers/:code',
    component: lazy(() => import('./DriverDetailView'))
  }
];

export default sharedDataRoutes;
