import React from 'react';
import { useSelector } from 'react-redux';
import { Redirect } from 'react-router-dom';
import PropTypes from 'prop-types';
import SplashScreen from 'src/components/SplashScreen';
import {
  developmentAuthEnabled,
  localMsalAuthEnabled,
  productionErpAuthEnabled
} from 'src/auth/developmentAuth';
import useLocalMsalAccount from 'src/auth/useLocalMsalAccount';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';

function LegacyGuestGuard({ children }) {
  const account = useSelector((state) => state.account);
  const isDevelopmentUser = account.user && account.user.authenticationType === 'Development';
  const isAuthenticated = account.user && (!isDevelopmentUser || developmentAuthEnabled);
  if (isAuthenticated) return <Redirect to="/app" />;
  return children;
}

function LocalMsalGuestGuard({ children }) {
  const { status: msalStatus } = useLocalMsalAccount();
  const { status: profileStatus } = useLocalAccountProfile();
  if (msalStatus === 'loading' || (msalStatus === 'authenticated'
    && ['loading', 'reauthenticating', 'logging-out'].includes(profileStatus))) {
    return <SplashScreen />;
  }
  if (msalStatus === 'authenticated' && profileStatus === 'ready') {
    return <Redirect to="/app" />;
  }
  return children;
}

function ProductionErpGuestGuard({ children }) {
  const auth = useStandaloneErpAuth();
  if (['loading', 'authenticating', 'logging-out'].includes(auth.status)) return <SplashScreen />;
  if (auth.status === 'authenticated') return <Redirect to="/app" />;
  return children;
}

function GuestGuard({ children }) {
  if (productionErpAuthEnabled) {
    return <ProductionErpGuestGuard>{children}</ProductionErpGuestGuard>;
  }
  return localMsalAuthEnabled
    ? <LocalMsalGuestGuard>{children}</LocalMsalGuestGuard>
    : <LegacyGuestGuard>{children}</LegacyGuestGuard>;
}
GuestGuard.propTypes = { children: PropTypes.any };
export default GuestGuard;
