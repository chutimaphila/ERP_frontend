import {
  NODE_ENV,
  DEV_MSAL_AUTH_FLAG,
  DEV_AUTH_BYPASS_FLAG,
  MSAL_CONFIGURATION,
  SAFETY_API_CONFIGURATION
} from 'src/config';

const legacyMode = { mode: 'legacy', error: null };

export const resolveAuthenticationMode = ({
  nodeEnv,
  localMsalFlag,
  bypassFlag,
  hasMsalConfiguration,
  hasApiConfiguration = true,
  msalConfigurationError = null,
  apiConfigurationError = null
}) => {
  if (nodeEnv === 'production') {
    if (!hasMsalConfiguration) {
      return {
        mode: 'production-erp',
        error: msalConfigurationError || 'Production Microsoft authentication is not configured.'
      };
    }
    if (!hasApiConfiguration) {
      return {
        mode: 'production-erp',
        error: apiConfigurationError || 'Production ERP API is not configured.'
      };
    }
    return { mode: 'production-erp', error: null };
  }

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
export const isProductionErpAuthEnabled = (nodeEnv) => nodeEnv === 'production';

const authenticationModeResult = resolveAuthenticationMode({
  nodeEnv: NODE_ENV,
  localMsalFlag: DEV_MSAL_AUTH_FLAG,
  bypassFlag: DEV_AUTH_BYPASS_FLAG,
  hasMsalConfiguration: MSAL_CONFIGURATION.configured,
  hasApiConfiguration: !SAFETY_API_CONFIGURATION.error,
  msalConfigurationError: MSAL_CONFIGURATION.error,
  apiConfigurationError: SAFETY_API_CONFIGURATION.error
});

export const authenticationMode = authenticationModeResult.mode;
export const authenticationConfigurationError = authenticationModeResult.error;
export const productionErpAuthEnabled = authenticationMode === 'production-erp';
export const localMsalAuthEnabled = authenticationMode === 'local-msal';
export const developmentAuthEnabled = authenticationMode === 'dev-bypass';

export const developmentUser = {
  name: 'Development User',
  firstName: 'Development',
  lastName: 'User',
  email: 'dev@safe-op.local',
  authenticationType: 'Development',
  role: 'Development',
  permissions: ['driver.read']
};
