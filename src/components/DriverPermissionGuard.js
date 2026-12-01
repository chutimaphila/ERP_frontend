import React from 'react';
import { Redirect } from 'react-router-dom';
import PropTypes from 'prop-types';
import useCurrentAppUser from 'src/auth/useCurrentAppUser';
import { canReadDriverInformation } from 'src/utils/permissions';
import AccessDeniedView from 'src/views/pages/AccessDeniedView';

export default function DriverPermissionGuard({ children }) {
  const user = useCurrentAppUser();
  if (!canReadDriverInformation(user)) {
    return user ? <AccessDeniedView /> : <Redirect to="/login" />;
  }
  return children;
}

DriverPermissionGuard.propTypes = { children: PropTypes.node.isRequired };
