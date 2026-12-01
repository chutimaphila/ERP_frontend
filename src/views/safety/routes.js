import React, { lazy } from 'react';
import { Redirect } from 'react-router-dom';
import DriverPermissionGuard from 'src/components/DriverPermissionGuard';

const safetyRoutes = [
  {
    exact: true,
    guard: DriverPermissionGuard,
    path: '/app/safety',
    component: () => <Redirect to="/app/safety/drivers" />
  },
  {
    exact: true,
    guard: DriverPermissionGuard,
    path: '/app/safety/drivers',
    component: lazy(() => import('./DriverListView'))
  },
  {
    exact: true,
    guard: DriverPermissionGuard,
    path: '/app/safety/drivers/:code',
    component: lazy(() => import('./DriverDetailView'))
  }
];

export default safetyRoutes;
