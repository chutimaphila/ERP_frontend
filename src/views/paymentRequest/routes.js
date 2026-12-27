import { lazy } from 'react';
import { LIST_PATH } from './paymentRequestUtils';

// The list page is a department module (views/departmentModules/routes.js).
const paymentRequestRoutes = [
  {
    exact: true,
    path: `${LIST_PATH}/:requestId`,
    component: lazy(() => import('./PaymentRequestDetailView'))
  }
];

export default paymentRequestRoutes;
