import React, { lazy } from 'react';
import { Redirect } from 'react-router-dom';

const safetyRoutes = [
  {
    exact: true,
    path: '/app/safety',
    component: () => <Redirect to="/app/safety/drivers" />
  },
  {
    exact: true,
    path: '/app/safety/drivers',
    component: lazy(() => import('./DriverListView'))
  }
];

export default safetyRoutes;
