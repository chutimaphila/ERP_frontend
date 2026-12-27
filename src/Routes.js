/* eslint-disable react/no-array-index-key */
import React, { lazy, Suspense, Fragment } from 'react';
import { Switch, Redirect, Route } from 'react-router-dom';

import DashboardLayout from 'src/layouts/DashboardLayout';
import LoadingScreen from 'src/components/LoadingScreen';
import AuthGuard from 'src/components/AuthGuard';
import GuestGuard from 'src/components/GuestGuard';
import sharedDataRoutes from 'src/views/shared-data/routes';
import sharedModuleRoutes from 'src/views/sharedModules/routes';
import departmentModuleRoutes from 'src/views/departmentModules/routes';
import vehicleInspectionRoutes from 'src/views/vehicleInspection/routes';
import checkinRoutes from 'src/views/checkin/routes';
import paymentRequestRoutes from 'src/views/paymentRequest/routes';

const routesConfig = [
  {
    exact: true,
    guard: AuthGuard,
    path: '/',
    component: () => <Redirect to="/app/notifications" />
  },
  {
    exact: true,
    path: '/404',
    component: lazy(() => import('src/views/pages/Error404View'))
  },
  {
    exact: true,
    guard: GuestGuard,
    path: '/login',
    component: lazy(() => import('src/views/auth/LoginView'))
  },
  {
    exact: true,
    path: '/login-unprotected',
    component: lazy(() => import('src/views/auth/LoginView'))
  },
  {
    exact: true,
    guard: GuestGuard,
    path: '/register',
    component: lazy(() => import('src/views/auth/RegisterView'))
  },
  {
    exact: true,
    path: '/register-unprotected',
    component: lazy(() => import('src/views/auth/RegisterView'))
  },
  {
    path: '/app',
    guard: AuthGuard,
    layout: DashboardLayout,
    routes: [
      {
        exact: true,
        path: '/app',
        component: () => <Redirect to="/app/notifications" />
      },
      {
        exact: true,
        path: '/app/access-denied',
        component: lazy(() => import('src/views/pages/AccessDeniedView'))
      },
      ...sharedDataRoutes,
      ...sharedModuleRoutes,
      ...departmentModuleRoutes,
      ...vehicleInspectionRoutes,
      ...checkinRoutes,
      ...paymentRequestRoutes,
      {
        component: () => <Redirect to="/404" />
      }
    ]
  },
  {
    component: () => <Redirect to="/404" />
  }
];

const renderRoutes = (routes) => (routes ? (
  <Suspense fallback={<LoadingScreen />}>
    <Switch>
      {routes.map((route, i) => {
        const Guard = route.guard || Fragment;
        const Layout = route.layout || Fragment;
        const Component = route.component;

        return (
          <Route
            key={i}
            path={route.path}
            exact={route.exact}
            render={(props) => (
              <Guard>
                <Layout>
                  {route.routes ? (
                    renderRoutes(route.routes)
                  ) : (
                    <Component {...props} />
                  )}
                </Layout>
              </Guard>
            )}
          />
        );
      })}
    </Switch>
  </Suspense>
) : null);

function Routes() {
  return renderRoutes(routesConfig);
}

export default Routes;
