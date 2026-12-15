import createSafetyApiClient from 'src/utils/safetyApiClient';
import { IS_DEVELOPMENT } from 'src/config';

const profileClient = createSafetyApiClient();
const requestConfig = { withCredentials: true };

function requestError(stage, error) {
  const wrapped = new Error('Account profile request failed.');
  wrapped.stage = stage;
  wrapped.httpStatus = error && error.response ? error.response.status : null;
  if (error && error.code === 'API_CONFIGURATION_ERROR') {
    wrapped.errorCode = 'API_CONFIGURATION_ERROR';
  } else if (wrapped.httpStatus) {
    wrapped.errorCode = `HTTP_${wrapped.httpStatus}`;
  } else {
    wrapped.errorCode = 'NETWORK_OR_CORS';
  }
  return wrapped;
}

function readProfile(envelope) {
  const data = envelope && envelope.data;
  const { csrfToken } = data || {};
  if (!envelope || envelope.status !== 'success' || !data
    || typeof data.fullname !== 'string' || typeof data.role !== 'string'
    || typeof data.posit !== 'string'
    || typeof csrfToken !== 'string' || !/^[a-f0-9]{64}$/.test(csrfToken)) {
    throw new Error('Account profile response is incomplete.');
  }
  const permissions = Array.isArray(data.permissions)
    ? data.permissions.filter((permission) => typeof permission === 'string')
    : [];
  return {
    fullname: data.fullname, role: data.role, posit: data.posit, permissions, csrfToken
  };
}

export async function requestAccountChallenge() {
  let response;
  try {
    response = await profileClient.post('/api/auth/challenge', null, requestConfig);
  } catch (error) {
    throw requestError('challenge_request', error);
  }
  const nonce = response.data && response.data.data && response.data.data.nonce;
  if (!response.data || response.data.status !== 'success' || typeof nonce !== 'string' || !nonce) {
    const error = new Error('Invalid challenge response envelope.');
    error.stage = 'challenge_response_mapping';
    error.httpStatus = response.status;
    error.errorCode = 'INVALID_CHALLENGE_ENVELOPE';
    throw error;
  }
  return nonce;
}

export async function beginAccountProfileReauthentication(instance) {
  const nonce = await requestAccountChallenge();
  try {
    window.sessionStorage.setItem('safeop.local-profile.pending-nonce', nonce);
    await instance.loginRedirect({
      scopes: ['openid', 'profile', 'email'],
      nonce,
      prompt: 'select_account'
    });
  } catch (error) {
    window.sessionStorage.removeItem('safeop.local-profile.pending-nonce');
    throw error;
  }
}

export async function exchangeAccountIdToken(idToken) {
  const response = await profileClient.post('/api/auth/microsoft-profile-exchange', { id_token: idToken }, {
    ...requestConfig, headers: { 'Content-Type': 'application/json' }
  }).catch((error) => { throw requestError('profile_exchange', error); });
  if (IS_DEVELOPMENT) {
    // eslint-disable-next-line no-console
    console.info('[SAFE-OP] Profile exchange response', { httpStatus: response.status });
  }
  return readProfile(response.data);
}

export async function restoreAccountProfile() {
  const response = await profileClient.get('/api/account/profile', requestConfig);
  if (IS_DEVELOPMENT) {
    // eslint-disable-next-line no-console
    console.info('[SAFE-OP] Profile restore response', { httpStatus: response.status });
  }
  return readProfile(response.data);
}

export async function logoutAccountProfile() {
  const response = await profileClient.post('/api/account/logout', {}, {
    ...requestConfig,
    headers: { 'Content-Type': 'application/json' }
  });
  if (!response.data || response.data.status !== 'success') {
    throw new Error('Unable to end account profile session.');
  }
}
