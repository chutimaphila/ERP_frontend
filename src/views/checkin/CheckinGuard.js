import React from 'react';
import { Redirect } from 'react-router-dom';
import PropTypes from 'prop-types';
import { localMsalAuthEnabled, productionErpAuthEnabled } from 'src/auth/developmentAuth';
import useCurrentAppUser from 'src/auth/useCurrentAppUser';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';
import SplashScreen from 'src/components/SplashScreen';
import { canUseCheckin } from 'src/utils/permissions';
import AccessDeniedView from 'src/views/pages/AccessDeniedView';

// Same session handling as VehiclePermissionGuard; UX only, the backend enforces checkin.use.
export default function CheckinGuard({ children }) {
  const user = useCurrentAppUser();
  const localProfile = useLocalAccountProfile();
  const erpAuth = useStandaloneErpAuth();

  if (productionErpAuthEnabled) {
    if (['loading', 'authenticating', 'logging-out'].includes(erpAuth.status)) return <SplashScreen />;
    if (erpAuth.status !== 'authenticated') return <Redirect to="/login" />;
  } else if (localMsalAuthEnabled) {
    if (['loading', 'reauthenticating'].includes(localProfile.status)) return <SplashScreen />;
    if (['anonymous', 'logging-out'].includes(localProfile.status)) return <Redirect to="/login" />;
    if (localProfile.status !== 'ready' || !user) {
      return <AccessDeniedView message="Account permissions could not be verified. Please sign in again." />;
    }
  }

  if (!canUseCheckin(user)) {
    return <AccessDeniedView message="Your ERP account does not have permission to open Employee Check-in." />;
  }
  return children;
}

CheckinGuard.propTypes = { children: PropTypes.node.isRequired };
