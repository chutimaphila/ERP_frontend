export const isDevelopmentAuthEnabled = (nodeEnv, bypassFlag) =>
  nodeEnv === 'development' && bypassFlag === 'true';

export const developmentAuthEnabled = isDevelopmentAuthEnabled(
  process.env.NODE_ENV,
  process.env.REACT_APP_DEV_AUTH_BYPASS
);

export const developmentUser = {
  name: 'Development User',
  firstName: 'Development',
  lastName: 'User',
  email: 'dev@safe-op.local',
  authenticationType: 'Development',
  role: 'Development'
};

