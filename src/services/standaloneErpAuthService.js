import createSafetyApiClient from 'src/utils/safetyApiClient';
import { AUTH_CSRF_HEADER } from 'src/config';

const client = createSafetyApiClient({ withCredentials: true });
const credentialedRequest = { withCredentials: true };

function requestFailure(stage, error) {
  const wrapped = new Error('ERP authentication request failed.');
  wrapped.stage = stage;
  wrapped.status = error && error.response ? error.response.status : null;
  wrapped.code = wrapped.status ? `HTTP_${wrapped.status}` : 'NETWORK_OR_CORS';
  return wrapped;
}

function readEnvelope(response, stage) {
  const envelope = response && response.data;
  if (!envelope || envelope.status !== 'success' || !envelope.data) {
    const error = new Error('ERP authentication response was invalid.');
    error.stage = stage;
    error.status = response ? response.status : null;
    error.code = 'INVALID_RESPONSE';
    throw error;
  }
  return envelope.data;
}

function readProfile(response) {
  const data = readEnvelope(response, 'profile');
  const validName = data.fullname === null || typeof data.fullname === 'string';
  const validPosition = data.posit === null || typeof data.posit === 'string';
  const { csrfToken } = data;
  if (typeof data.id !== 'string' || !data.id.trim()
    || typeof data.role !== 'string' || !data.role.trim()
    || !validName || !validPosition
    || typeof csrfToken !== 'string' || !/^[a-f0-9]{64}$/.test(csrfToken)) {
    const error = new Error('ERP account profile response was incomplete.');
    error.stage = 'profile_mapping';
    error.status = response.status;
    error.code = 'INVALID_PROFILE';
    throw error;
  }

  const permissions = Array.isArray(data.permissions)
    ? data.permissions.filter((permission) => typeof permission === 'string')
    : [];
  return {
    id: data.id,
    fullname: data.fullname,
    role: data.role,
    posit: data.posit,
    csrfToken,
    permissions
  };
}

export async function requestStandaloneErpChallenge() {
  try {
    const response = await client.post('/api/auth/challenge', null, credentialedRequest);
    const data = readEnvelope(response, 'challenge');
    if (typeof data.nonce !== 'string' || !/^[a-f0-9]{64}$/.test(data.nonce)) {
      const error = new Error('ERP authentication challenge was invalid.');
      error.stage = 'challenge_mapping';
      error.status = response.status;
      error.code = 'INVALID_CHALLENGE';
      throw error;
    }
    return data.nonce;
  } catch (error) {
    if (error.stage) throw error;
    throw requestFailure('challenge', error);
  }
}

export async function exchangeStandaloneErpIdToken(idToken) {
  if (typeof idToken !== 'string' || !idToken.trim()) {
    const error = new Error('Microsoft sign-in did not return an ID token.');
    error.stage = 'token_exchange';
    error.code = 'MISSING_ID_TOKEN';
    throw error;
  }
  try {
    const response = await client.post('/api/auth/microsoft-login', { id_token: idToken }, {
      ...credentialedRequest,
      headers: { 'Content-Type': 'application/json' }
    });
    const data = readEnvelope(response, 'login');
    if (!data.user || typeof data.csrfToken !== 'string'
      || !/^[a-f0-9]{64}$/.test(data.csrfToken)) {
      const error = new Error('ERP login response was incomplete.');
      error.stage = 'login_mapping';
      error.status = response.status;
      error.code = 'INVALID_LOGIN_RESPONSE';
      throw error;
    }
  } catch (error) {
    if (error.stage) throw error;
    throw requestFailure('token_exchange', error);
  }
}

export async function restoreStandaloneErpProfile() {
  try {
    const response = await client.get('/api/account/profile', credentialedRequest);
    return readProfile(response);
  } catch (error) {
    if (error.stage) throw error;
    throw requestFailure('profile', error);
  }
}

export async function logoutStandaloneErpSession(csrfToken) {
  if (typeof csrfToken !== 'string' || !/^[a-f0-9]{64}$/.test(csrfToken)) {
    const error = new Error('ERP session security token is unavailable.');
    error.stage = 'logout';
    error.code = 'MISSING_CSRF_TOKEN';
    throw error;
  }
  try {
    const response = await client.post('/api/account/logout', {}, {
      ...credentialedRequest,
      headers: {
        'Content-Type': 'application/json',
        [AUTH_CSRF_HEADER]: csrfToken
      }
    });
    const envelope = response && response.data;
    if (!envelope || envelope.status !== 'success') {
      const error = new Error('ERP application logout failed.');
      error.stage = 'logout';
      error.status = response ? response.status : null;
      error.code = 'INVALID_LOGOUT_RESPONSE';
      throw error;
    }
  } catch (error) {
    if (error.stage) throw error;
    throw requestFailure('logout', error);
  }
}
