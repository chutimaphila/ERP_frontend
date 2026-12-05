import React, { lazy } from 'react';
import { Redirect } from 'react-router-dom';

const sharedDataRoutes = [
  {
    exact: true,
    path: '/app/safety',
    component: () => <Redirect to="/app/safety/drivers" />
  },
  {
    exact: true,
    path: '/app/safety/drivers',
    component: lazy(() => import('./DriverListView'))
  },
  {
    exact: true,
    path: '/app/safety/drivers/:code',
    component: lazy(() => import('./DriverDetailView'))
  }
];

export default sharedDataRoutes;
