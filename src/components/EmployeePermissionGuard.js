import React from 'react';
import PropTypes from 'prop-types';
import { canReadEmployeeInformation } from 'src/utils/permissions';
import VehiclePermissionGuard from './VehiclePermissionGuard';

// Company employee registry: requires employee.read from the Backend profile.
export default function EmployeePermissionGuard({ children }) {
  return (
    <VehiclePermissionGuard
      canAccess={canReadEmployeeInformation}
      deniedMessage="Your ERP account does not have permission to open Employee Information."
    >
      {children}
    </VehiclePermissionGuard>
  );
}

EmployeePermissionGuard.propTypes = { children: PropTypes.node.isRequired };
