import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import PropTypes from 'prop-types';
import SplashScreen from 'src/components/SplashScreen';
import { setUserData, logout } from 'src/actions/accountActions';
import authService from 'src/services/authService';
import {
  authenticationConfigurationError,
  developmentAuthEnabled,
  localMsalAuthEnabled,
  productionErpAuthEnabled
} from 'src/auth/developmentAuth';
import useLocalMsalAccount from 'src/auth/useLocalMsalAccount';
import { LocalAccountProfileProvider } from 'src/context/LocalAccountProfileContext';
import { StandaloneErpAuthProvider } from 'src/context/StandaloneErpAuthContext';

function LegacyAuth({ children }) {
  const dispatch = useDispatch();
  const [isLoading, setLoading] = useState(true);
  useEffect(() => {
    const initAuth = async () => {
      authService.setAxiosInterceptors({ onLogout: () => dispatch(logout()) });
      if (developmentAuthEnabled) {
        setLoading(false);
        return;
      }
      authService.handleAuthentication();
      if (authService.isAuthenticated()) {
        const user = await authService.loginInWithToken();
        await dispatch(setUserData(user));
      }
      setLoading(false);
    };
    initAuth();
  }, [dispatch]);
  if (isLoading) return <SplashScreen />;
  return children;
}
LegacyAuth.propTypes = { children: PropTypes.node.isRequired };

function LocalMsalAuth({ children }) {
  const { status } = useLocalMsalAccount();
  if (status === 'loading') return <SplashScreen />;
  return <LocalAccountProfileProvider>{children}</LocalAccountProfileProvider>;
}
LocalMsalAuth.propTypes = { children: PropTypes.node.isRequired };

function Auth({ children }) {
  if (authenticationConfigurationError) {
    return <div role="alert" style={{ padding: 24 }}>{authenticationConfigurationError}</div>;
  }
  if (productionErpAuthEnabled) {
    return <StandaloneErpAuthProvider>{children}</StandaloneErpAuthProvider>;
  }
  if (localMsalAuthEnabled) return <LocalMsalAuth>{children}</LocalMsalAuth>;
  return <LegacyAuth>{children}</LegacyAuth>;
}
Auth.propTypes = { children: PropTypes.any };
export default Auth;
