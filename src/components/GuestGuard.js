import React from 'react';
import { useSelector } from 'react-redux';
import { Redirect } from 'react-router-dom';
import PropTypes from 'prop-types';
import SplashScreen from 'src/components/SplashScreen';
import {
  developmentAuthEnabled,
  localMsalAuthEnabled
} from 'src/auth/developmentAuth';
import useLocalMsalAccount from 'src/auth/useLocalMsalAccount';

function LegacyGuestGuard({ children }) {
  const account = useSelector((state) => state.account);

  const isDevelopmentUser = account.user && account.user.authenticationType === 'Development';
  const isAuthenticated = account.user && (!isDevelopmentUser || developmentAuthEnabled);

  if (isAuthenticated) {
    return <Redirect to="/app/account" />;
  }

  return children;
}

function LocalMsalGuestGuard({ children }) {
  const { status } = useLocalMsalAccount();

  if (status === 'loading') {
    return <SplashScreen />;
  }

  if (status === 'authenticated') {
    return <Redirect to="/app/safety/drivers" />;
  }

  return children;
}

function GuestGuard({ children }) {
  return localMsalAuthEnabled
    ? <LocalMsalGuestGuard>{children}</LocalMsalGuestGuard>
    : <LegacyGuestGuard>{children}</LegacyGuestGuard>;
}

GuestGuard.propTypes = {
  children: PropTypes.any
};

export default GuestGuard;
