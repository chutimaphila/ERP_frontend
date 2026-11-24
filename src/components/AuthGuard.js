import React from 'react';
import { useSelector } from 'react-redux';
import { Redirect } from 'react-router-dom';
import PropTypes from 'prop-types';
import { developmentAuthEnabled } from 'src/auth/developmentAuth';

function AuthGuard({ children }) {
  const account = useSelector((state) => state.account);

  const isDevelopmentUser = account.user && account.user.authenticationType === 'Development';
  const isAuthenticated = account.user && (!isDevelopmentUser || developmentAuthEnabled);

  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }

  return children;
}

AuthGuard.propTypes = {
  children: PropTypes.any
};

export default AuthGuard;
