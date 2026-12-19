import React from 'react';
import { Redirect } from 'react-router-dom';
import PropTypes from 'prop-types';
import { localMsalAuthEnabled, productionErpAuthEnabled } from 'src/auth/developmentAuth';
import useCurrentAppUser from 'src/auth/useCurrentAppUser';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';
import SplashScreen from 'src/components/SplashScreen';
import { canReadVehicleInspection } from 'src/utils/permissions';
import AccessDeniedView from 'src/views/pages/AccessDeniedView';

const accessDeniedMessage = 'Your ERP account does not have permission to open Vehicle Inspection.';
const profileUnavailableMessage = 'Account permissions could not be verified. Please sign in again.';

export default function VehiclePermissionGuard({ children, canAccess, deniedMessage }) {
  const user = useCurrentAppUser();
  const localProfile = useLocalAccountProfile();
  const erpAuth = useStandaloneErpAuth();

  if (productionErpAuthEnabled) {
    if (['loading', 'authenticating', 'logging-out'].includes(erpAuth.status)) {
      return <SplashScreen />;
    }
    if (erpAuth.status !== 'authenticated') {
      return <Redirect to="/login" />;
    }
  } else if (localMsalAuthEnabled) {
    if (['loading', 'reauthenticating'].includes(localProfile.status)) {
      return <SplashScreen />;
    }
    if (['anonymous', 'logging-out'].includes(localProfile.status)) {
      return <Redirect to="/login" />;
    }
    if (localProfile.status !== 'ready' || !user) {
      return <AccessDeniedView message={profileUnavailableMessage} />;
    }
  }

  if (!canAccess(user)) {
    return <AccessDeniedView message={deniedMessage} />;
  }

  return children;
}

VehiclePermissionGuard.propTypes = {
  children: PropTypes.node.isRequired,
  // Other permission-gated pages reuse this guard with their own check.
  canAccess: PropTypes.func,
  deniedMessage: PropTypes.string
};

VehiclePermissionGuard.defaultProps = {
  canAccess: canReadVehicleInspection,
  deniedMessage: accessDeniedMessage
};
