import { lazy } from 'react';
import CheckinGuard from './CheckinGuard';

const checkinRoutes = [
  {
    exact: true,
    guard: CheckinGuard,
    path: '/app/checkin',
    component: lazy(() => import('./CheckinSessionsView'))
  },
  {
    exact: true,
    guard: CheckinGuard,
    path: '/app/checkin/:sessionId',
    component: lazy(() => import('./CheckinSessionView'))
  }
];

export default checkinRoutes;
