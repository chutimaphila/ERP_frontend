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
import { Button, Box, Typography } from '@material-ui/core';

function LegacyAuthGuard({ children }) {
  const account = useSelector((state) => state.account);
  const isDevelopmentUser = account.user && account.user.authenticationType === 'Development';
  const isAuthenticated = account.user && (!isDevelopmentUser || developmentAuthEnabled);
  if (!isAuthenticated) return <Redirect to="/login" />;
  return children;
}

function LocalMsalAuthGuard({ children }) {
  const { status } = useLocalMsalAccount();
  if (status === 'loading') return <SplashScreen />;
  if (status !== 'authenticated') return <Redirect to="/login" />;
  return children;
}

function ProductionErpAuthGuard({ children }) {
  const auth = useStandaloneErpAuth();
  if (['loading', 'authenticating', 'logging-out'].includes(auth.status)) return <SplashScreen />;
  if (auth.status === 'anonymous') return <Redirect to="/login" />;
  if (auth.status === 'error') {
    return (
      <Box role="alert" p={4}>
        <Typography>{auth.error || 'Unable to verify your ERP session.'}</Typography>
        <Button color="primary" onClick={auth.restoreSession}>Retry</Button>
      </Box>
    );
  }
  return children;
}

function AuthGuard({ children }) {
  if (productionErpAuthEnabled) return <ProductionErpAuthGuard>{children}</ProductionErpAuthGuard>;
  return localMsalAuthEnabled
    ? <LocalMsalAuthGuard>{children}</LocalMsalAuthGuard>
    : <LegacyAuthGuard>{children}</LegacyAuthGuard>;
}
AuthGuard.propTypes = { children: PropTypes.any };
export default AuthGuard;
