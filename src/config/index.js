export const APP_VERSION = '2.0.0';
export const API_BASE_URL = '/api';
export const ENABLE_REDUX_LOGGER = false;
export const PRODUCTION_APP_BASE_PATH = '/new-erp';

const { NODE_ENV: runtimeNodeEnv } = process.env;
export const NODE_ENV = runtimeNodeEnv;
export const IS_DEVELOPMENT = NODE_ENV === 'development';
export const IS_PRODUCTION = NODE_ENV === 'production';

export function normalizeAppBasePath(publicUrl) {
  if (!publicUrl) return '/';

  let pathname = publicUrl;
  try {
    pathname = new URL(publicUrl, 'http://localhost').pathname;
  } catch (error) {
    return '/';
  }

  const normalizedPath = `/${pathname}`.replace(/\/+/g, '/').replace(/\/$/, '');
  return normalizedPath || '/';
}

export function resolveAppBasePath(nodeEnv, publicUrl) {
  if (nodeEnv !== 'production') {
    return { basePath: normalizeAppBasePath(publicUrl), error: null };
  }

  if (publicUrl !== PRODUCTION_APP_BASE_PATH && publicUrl !== `${PRODUCTION_APP_BASE_PATH}/`) {
    return {
      basePath: '/',
      error: `PUBLIC_URL must be ${PRODUCTION_APP_BASE_PATH} for Production deployment.`
    };
  }

  return { basePath: PRODUCTION_APP_BASE_PATH, error: null };
}

export const APP_BASE_PATH_CONFIGURATION = resolveAppBasePath(NODE_ENV, process.env.PUBLIC_URL);
export const APP_BASE_PATH = APP_BASE_PATH_CONFIGURATION.basePath;

export function getPublicAssetPath(assetPath, basePath = APP_BASE_PATH) {
  const normalizedAssetPath = String(assetPath || '').replace(/^\/+/, '');
  const normalizedBasePath = normalizeAppBasePath(basePath);
  return normalizedBasePath === '/' ? `/${normalizedAssetPath}` : `${normalizedBasePath}/${normalizedAssetPath}`;
}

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

export function resolveSafetyApiConfiguration(
  nodeEnv,
  configuredUrl,
  appBasePath = APP_BASE_PATH,
  appBasePathError = null,
  frontendRedirectUri = ''
) {
  if (nodeEnv === 'development') {
    return { baseUrl: '', error: null };
  }
  if (appBasePathError) {
    return { baseUrl: '', error: appBasePathError };
  }
  if (appBasePath !== PRODUCTION_APP_BASE_PATH) {
    return {
      baseUrl: '',
      error: `Production API requests require the ${PRODUCTION_APP_BASE_PATH} application path.`
    };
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

  const frontendResult = resolveUrl(frontendRedirectUri, {
    nodeEnv,
    requireHttps: nodeEnv === 'production'
  });
  if (frontendResult.error) {
    return {
      baseUrl: '',
      error: 'A valid HTTPS REACT_APP_MSAL_REDIRECT_URI is required to verify the same-origin API.'
    };
  }
  const frontendUrl = new URL(frontendResult.url);
  const frontendPath = frontendUrl.pathname.replace(/\/$/, '') || '/';
  if (frontendUrl.origin !== new URL(result.url).origin) {
    return { baseUrl: '', error: 'REACT_APP_SAFETY_API_URL must use the frontend origin.' };
  }
  if (frontendPath !== appBasePath) {
    return { baseUrl: '', error: `REACT_APP_MSAL_REDIRECT_URI must use the ${appBasePath} application path.` };
  }

  return { baseUrl: `${result.url}${appBasePath}`, error: null };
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
  if (result.error) return { configured: false, error: result.error };
  if (nodeEnv === 'production') {
    const redirectPath = new URL(result.url).pathname.replace(/\/$/, '') || '/';
    if (redirectPath !== PRODUCTION_APP_BASE_PATH) {
      return {
        configured: false,
        error: `Production Microsoft redirect URI must use the ${PRODUCTION_APP_BASE_PATH} application path.`
      };
    }
  }
  return { configured: true, error: null };
}

export const MSAL_CLIENT_ID = readEnv('REACT_APP_MSAL_CLIENT_ID');
export const MSAL_TENANT_ID = readEnv('REACT_APP_MSAL_TENANT_ID');
export const MSAL_REDIRECT_URI = readEnv('REACT_APP_MSAL_REDIRECT_URI');
export const MSAL_CONFIGURATION = resolveMsalConfiguration({
  nodeEnv: NODE_ENV,
  clientId: MSAL_CLIENT_ID,
  tenantId: MSAL_TENANT_ID,
  redirectUri: MSAL_REDIRECT_URI
});

export const SAFETY_API_CONFIGURATION = resolveSafetyApiConfiguration(
  NODE_ENV,
  readEnv('REACT_APP_SAFETY_API_URL'),
  APP_BASE_PATH,
  APP_BASE_PATH_CONFIGURATION.error,
  MSAL_REDIRECT_URI
);
export const SAFETY_API_BASE_URL = SAFETY_API_CONFIGURATION.baseUrl;
export const SAFETY_API_CONFIGURATION_ERROR = SAFETY_API_CONFIGURATION.error;

export const AUTH_CSRF_HEADER = readEnv('REACT_APP_AUTH_CSRF_HEADER') || 'X-CSRF-Token';
export const DEV_MSAL_AUTH_FLAG = readEnv('REACT_APP_DEV_MSAL_AUTH');
export const DEV_AUTH_BYPASS_FLAG = readEnv('REACT_APP_DEV_AUTH_BYPASS');
export const GA_MEASUREMENT_ID = readEnv('REACT_APP_GA_MEASUREMENT_ID');

export default {};
