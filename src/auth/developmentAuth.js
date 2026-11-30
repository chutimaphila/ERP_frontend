import {
  NODE_ENV,
  DEV_MSAL_AUTH_FLAG,
  DEV_AUTH_BYPASS_FLAG,
  MSAL_CONFIGURATION
} from 'src/config';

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
  nodeEnv: NODE_ENV,
  localMsalFlag: DEV_MSAL_AUTH_FLAG,
  bypassFlag: DEV_AUTH_BYPASS_FLAG,
  hasMsalConfiguration: MSAL_CONFIGURATION.configured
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
