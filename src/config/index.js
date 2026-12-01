export const APP_VERSION = '2.0.0';
export const API_BASE_URL = '/api';
export const ENABLE_REDUX_LOGGER = false;

const { NODE_ENV: runtimeNodeEnv } = process.env;
export const NODE_ENV = runtimeNodeEnv;
export const IS_DEVELOPMENT = NODE_ENV === 'development';
export const IS_PRODUCTION = NODE_ENV === 'production';

const readEnv = (name) => {
  const value = process.env[name];
  return (value || '').trim();
};
const isLoopback = (hostname) => {
  const normalizedHostname = hostname.toLowerCase();
  return normalizedHostname === 'localhost'
    || normalizedHostname.endsWith('.localhost')
    || normalizedHostname.startsWith('127.')
    || normalizedHostname === '0.0.0.0'
    || normalizedHostname === '[::1]'
    || normalizedHostname === '[::]'
    || normalizedHostname.startsWith('[::ffff:127.');
};

function resolveUrl(value, { nodeEnv, requireHttps = false } = {}) {
  if (!value) return { url: '', error: 'A URL is required.' };
  try {
    const parsed = new URL(value);
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password
      || parsed.search || parsed.hash) {
      throw new Error();
    }
    if (requireHttps && parsed.protocol !== 'https:') throw new Error();
    if (nodeEnv === 'production' && isLoopback(parsed.hostname)) throw new Error();
    return { url: parsed.toString().replace(/\/$/, ''), error: null };
  } catch (error) {
    return { url: '', error: 'URL must be a valid absolute HTTP(S) URL without credentials, query, or fragment.' };
  }
}

export function resolveSafetyApiConfiguration(nodeEnv, configuredUrl) {
  if (nodeEnv === 'development') {
    return { baseUrl: '', error: null };
  }
  if (!configuredUrl) {
    return { baseUrl: '', error: 'REACT_APP_SAFETY_API_URL is required outside local development.' };
  }
  const result = resolveUrl(configuredUrl, {
    nodeEnv,
    requireHttps: nodeEnv === 'production'
  });
  if (result.error) return { baseUrl: '', error: result.error };
  if (new URL(result.url).pathname !== '/') {
    return { baseUrl: '', error: 'REACT_APP_SAFETY_API_URL must be an API host without a path.' };
  }
  return { baseUrl: result.url, error: result.error };
}

export function resolveMsalConfiguration({
  nodeEnv,
  clientId,
  tenantId,
  redirectUri
}) {
  const values = [clientId, tenantId, redirectUri];
  if (values.every((value) => !value)) return { configured: false, error: null };
  if (values.some((value) => !value)) {
    return { configured: false, error: 'Microsoft client ID, tenant ID, and redirect URI must be configured together.' };
  }
  const result = resolveUrl(redirectUri, {
    nodeEnv,
    requireHttps: nodeEnv === 'production'
  });
  return { configured: !result.error, error: result.error };
}

export const SAFETY_API_CONFIGURATION = resolveSafetyApiConfiguration(
  NODE_ENV,
  readEnv('REACT_APP_SAFETY_API_URL')
);
export const SAFETY_API_BASE_URL = SAFETY_API_CONFIGURATION.baseUrl;
export const SAFETY_API_CONFIGURATION_ERROR = SAFETY_API_CONFIGURATION.error;

export const MSAL_CLIENT_ID = readEnv('REACT_APP_MSAL_CLIENT_ID');
export const MSAL_TENANT_ID = readEnv('REACT_APP_MSAL_TENANT_ID');
export const MSAL_REDIRECT_URI = readEnv('REACT_APP_MSAL_REDIRECT_URI');
export const MSAL_CONFIGURATION = resolveMsalConfiguration({
  nodeEnv: NODE_ENV,
  clientId: MSAL_CLIENT_ID,
  tenantId: MSAL_TENANT_ID,
  redirectUri: MSAL_REDIRECT_URI
});

export const AUTH_CSRF_HEADER = readEnv('REACT_APP_AUTH_CSRF_HEADER') || 'X-CSRF-Token';
export const DEV_MSAL_AUTH_FLAG = readEnv('REACT_APP_DEV_MSAL_AUTH');
export const DEV_AUTH_BYPASS_FLAG = readEnv('REACT_APP_DEV_AUTH_BYPASS');
export const GA_MEASUREMENT_ID = readEnv('REACT_APP_GA_MEASUREMENT_ID');

export default {};
