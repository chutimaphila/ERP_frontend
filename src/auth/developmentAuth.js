const legacyMode = { mode: 'legacy', error: null };

export const resolveAuthenticationMode = ({
  nodeEnv,
  localMsalFlag,
  bypassFlag,
  hasMsalConfiguration
}) => {
  if (nodeEnv !== 'development') {
    return legacyMode;
  }

  const flags = [localMsalFlag, bypassFlag];
  if (flags.some((flag) => flag && flag !== 'true' && flag !== 'false')) {
    return {
      mode: 'legacy',
      error: 'Development authentication flags must be true or false.'
    };
  }

  const localMsalEnabled = localMsalFlag === 'true';
  const bypassEnabled = bypassFlag === 'true';

  if (localMsalEnabled && bypassEnabled) {
    return {
      mode: 'legacy',
      error: 'Local Microsoft authentication and development bypass cannot both be enabled.'
    };
  }

  if (localMsalEnabled && !hasMsalConfiguration) {
    return {
      mode: 'legacy',
      error: 'Local Microsoft authentication requires valid Microsoft configuration.'
    };
  }

  if (localMsalEnabled) {
    return { mode: 'local-msal', error: null };
  }

  if (bypassEnabled) {
    return { mode: 'dev-bypass', error: null };
  }

  return legacyMode;
};

export const isDevelopmentAuthEnabled = (nodeEnv, bypassFlag) => nodeEnv === 'development' && bypassFlag === 'true';

const authenticationModeResult = resolveAuthenticationMode({
  nodeEnv: process.env.NODE_ENV,
  localMsalFlag: process.env.REACT_APP_DEV_MSAL_AUTH,
  bypassFlag: process.env.REACT_APP_DEV_AUTH_BYPASS,
  hasMsalConfiguration: Boolean(
    process.env.REACT_APP_MSAL_CLIENT_ID
      && process.env.REACT_APP_MSAL_TENANT_ID
      && process.env.REACT_APP_MSAL_REDIRECT_URI
  )
});

export const authenticationMode = authenticationModeResult.mode;
export const authenticationConfigurationError = authenticationModeResult.error;
export const localMsalAuthEnabled = authenticationMode === 'local-msal';
export const developmentAuthEnabled = authenticationMode === 'dev-bypass';

export const developmentUser = {
  name: 'Development User',
  firstName: 'Development',
  lastName: 'User',
  email: 'dev@safe-op.local',
  authenticationType: 'Development',
  role: 'Development'
};
