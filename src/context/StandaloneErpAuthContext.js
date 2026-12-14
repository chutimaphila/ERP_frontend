import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import PropTypes from 'prop-types';
import { EventType, InteractionStatus, InteractionType } from '@azure/msal-browser';
import { useMsal } from '@azure/msal-react';
import { useHistory } from 'react-router-dom';
import { IS_DEVELOPMENT } from 'src/config';
import { subscribeToMsalLoginResult } from 'src/auth/msalLoginResultBridge';
import {
  exchangeStandaloneErpIdToken,
  logoutStandaloneErpSession,
  requestStandaloneErpChallenge,
  restoreStandaloneErpProfile
} from 'src/services/standaloneErpAuthService';
import { subscribeToDriverAuthorizationFailure } from 'src/utils/erpSessionEvents';
import { clearAuthReturnPath, consumeAuthReturnPath } from 'src/utils/authReturnPath';

const PENDING_NONCE_KEY = 'erp.standalone.pending-nonce';
const SILENT_ATTEMPTED_KEY = 'erp.standalone.silent-attempted';
const LOGOUT_MARKER_KEY = 'erp.standalone.explicit-logout';

function logAuthEvent(message, details = {}) {
  if (!IS_DEVELOPMENT) return;
  // eslint-disable-next-line no-console
  console.info(`[SAFE-OP] ${message}`, details);
}

function logAuthFailure(message, error) {
  if (!IS_DEVELOPMENT) return;
  // eslint-disable-next-line no-console
  console.error(`[SAFE-OP] ${message}`, {
    httpStatus: (error && (error.status || error.httpStatus)) || null,
    errorCode: (error && (error.code || error.errorCode)) || 'AUTHENTICATION_ERROR'
  });
}

const AuthContext = createContext({
  user: null,
  status: 'loading',
  error: null,
  startLogin: async () => {},
  restoreSession: async () => {},
  logout: async () => {}
});

function authErrorMessage(error) {
  if (error && error.status === 401) {
    return 'Microsoft sign-in was not accepted for an eligible ERP account.';
  }
  if (error && error.status === 403) {
    return 'The ERP authentication request was rejected. Check the configured application origin.';
  }
  if (error && error.status === 404) {
    return 'ERP authentication is not enabled on this server.';
  }
  return 'Unable to connect to ERP authentication. Please try again later.';
}

function clearPendingNonce() {
  try {
    window.sessionStorage.removeItem(PENDING_NONCE_KEY);
  } catch (storageError) {
    // The nonce is short-lived and is never used as an authentication credential by itself.
  }
}

export function StandaloneErpAuthProvider({ children }) {
  const { instance, inProgress } = useMsal();
  const history = useHistory();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const currentUser = useRef(null);
  const renewExpiredSession = useRef(null);
  const logoutPending = useRef(false);
  const restoreStarted = useRef(false);
  const loginInProgress = useRef(false);
  const silentAttemptInProgress = useRef(false);
  const loginResultHandled = useRef(new Set());
  const loginNonceHandled = useRef(new Set());
  const loginNonceInProgress = useRef(null);
  const loginResultSeen = useRef(false);
  const mounted = useRef(false);
  const profileRefreshPromise = useRef(null);
  const profileRevision = useRef(0);
  const lastVisibilityRefreshAt = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const clearUser = useCallback(() => {
    profileRevision.current += 1;
    profileRefreshPromise.current = null;
    currentUser.current = null;
    setUser(null);
  }, []);

  const acceptProfile = useCallback((profile) => {
    profileRevision.current += 1;
    profileRefreshPromise.current = null;
    const previous = currentUser.current;
    if (previous && previous.id !== profile.id) {
      history.replace('/app');
    }
    try { window.sessionStorage.removeItem(SILENT_ATTEMPTED_KEY); } catch (storageError) { /* optional marker */ }
    logoutPending.current = false;
    currentUser.current = profile;
    setUser(profile);
    setStatus('authenticated');
    setError(null);
  }, [history]);

  const refreshProfile = useCallback(() => {
    if (!mounted.current || !currentUser.current || status !== 'authenticated') {
      return Promise.resolve(null);
    }
    if (profileRefreshPromise.current) return profileRefreshPromise.current;
    const requestedRevision = profileRevision.current;
    const refreshPromise = restoreStandaloneErpProfile().then((profile) => {
      if (!mounted.current || profileRevision.current !== requestedRevision
        || !currentUser.current) return null;
      acceptProfile(profile);
      return profile;
    }).catch((refreshError) => {
      if (!mounted.current || profileRevision.current !== requestedRevision) return null;
      if (refreshError.status === 401 && renewExpiredSession.current) {
        renewExpiredSession.current();
      } else if (refreshError.status === 404) {
        clearUser();
        setStatus('anonymous');
        setError(null);
      }
      // A transient profile failure must not discard a still-valid local session.
      return null;
    }).finally(() => {
      if (profileRefreshPromise.current === refreshPromise) {
        profileRefreshPromise.current = null;
      }
    });
    profileRefreshPromise.current = refreshPromise;
    return refreshPromise;
  }, [acceptProfile, clearUser, status]);

  const getCurrentProfile = useCallback(() => currentUser.current, []);
  const getProfileRevision = useCallback(() => profileRevision.current, []);

  const restoreSession = useCallback(async ({ showLoading = true } = {}) => {
    if (showLoading) setStatus('loading');
    const requestedRevision = profileRevision.current;
    logAuthEvent('Profile restoration started');
    try {
      const profile = await restoreStandaloneErpProfile();
      if (!mounted.current || profileRevision.current !== requestedRevision
        || loginInProgress.current || loginResultSeen.current) return null;
      acceptProfile(profile);
      logAuthEvent('Profile restoration succeeded');
      return profile;
    } catch (restoreError) {
      if (!mounted.current || profileRevision.current !== requestedRevision
        || loginInProgress.current || loginResultSeen.current) return null;
      logAuthFailure('Profile restoration failed', restoreError);
      if (restoreError.status === 401) {
        clearUser();
        setStatus('anonymous');
        setError(null);
      } else {
        setStatus('error');
        setError(restoreError.status === 404
          ? 'ERP authentication is not enabled on this server.'
          : 'Unable to verify the ERP application session.');
      }
      return restoreError.status === 401 ? 'unauthenticated' : null;
    }
  }, [acceptProfile, clearUser]);

  const startLogin = useCallback(async () => {
    if (loginInProgress.current) return;
    try { window.sessionStorage.removeItem(LOGOUT_MARKER_KEY); } catch (storageError) { /* optional marker */ }
    loginInProgress.current = true;
    loginResultSeen.current = false;
    setError(null);
    setStatus('authenticating');
    try {
      logAuthEvent('Authentication challenge request started');
      const nonce = await requestStandaloneErpChallenge();
      logAuthEvent('Authentication challenge received');
      window.sessionStorage.setItem(PENDING_NONCE_KEY, nonce);
      logAuthEvent('Microsoft redirect started');
      await instance.loginRedirect({
        scopes: ['openid', 'profile'],
        nonce,
        prompt: 'select_account'
      });
    } catch (loginError) {
      logAuthFailure('Challenge request or Microsoft redirect failed', loginError);
      clearPendingNonce();
      loginInProgress.current = false;
      setStatus('anonymous');
      setError(authErrorMessage(loginError));
    }
  }, [instance]);

  const handleLoginResult = useCallback(async (result) => {
    const accountId = result && result.account && result.account.homeAccountId;
    const resultId = result && (result.uniqueId || accountId);
    const nonceClaim = result && result.idTokenClaims && result.idTokenClaims.nonce;
    const resultKey = `${resultId || 'unknown'}:${nonceClaim || 'missing'}`;
    if (loginResultHandled.current.has(resultKey)
      || (nonceClaim && loginNonceHandled.current.has(nonceClaim))) return;
    loginResultHandled.current.add(resultKey);
    loginResultSeen.current = true;
    loginInProgress.current = true;
    logAuthEvent('MSAL redirect result delivered to authentication context');

    let expectedNonce = null;
    try {
      expectedNonce = window.sessionStorage.getItem(PENDING_NONCE_KEY);
    } catch (storageError) {
      expectedNonce = null;
    }

    if (!expectedNonce || !result || !result.account || !result.idToken
      || nonceClaim !== expectedNonce) {
      let reason = 'nonce_mismatch';
      if (!expectedNonce) reason = 'missing_pending_nonce';
      else if (!result || !result.account || !result.idToken) reason = 'incomplete_result';
      logAuthEvent('Nonce validation failed', {
        reason
      });
      clearPendingNonce();
      loginInProgress.current = false;
      setStatus('anonymous');
      setError('Microsoft sign-in could not be verified. Please sign in again.');
      return;
    }
    logAuthEvent('Nonce validation succeeded');
    if (loginNonceInProgress.current === expectedNonce
      || loginNonceHandled.current.has(expectedNonce)) return;
    loginNonceHandled.current.add(expectedNonce);
    loginNonceInProgress.current = expectedNonce;

    setStatus('authenticating');
    clearUser();
    setError(null);
    try {
      logAuthEvent('Backend ID token exchange started');
      await exchangeStandaloneErpIdToken(result.idToken);
      if (!mounted.current) return;
      logAuthEvent('Backend ID token exchange succeeded');
      logAuthEvent('Post-login profile restoration started');
      const profile = await restoreStandaloneErpProfile();
      if (!mounted.current) return;
      logAuthEvent('Post-login profile restoration succeeded');
      acceptProfile(profile);
      history.replace(consumeAuthReturnPath() || '/app');
    } catch (loginError) {
      if (!mounted.current) return;
      logAuthFailure('Backend authentication or profile restoration failed', loginError);
      clearUser();
      setStatus('anonymous');
      setError(authErrorMessage(loginError));
    } finally {
      clearPendingNonce();
      loginNonceInProgress.current = null;
      loginInProgress.current = false;
    }
  }, [acceptProfile, clearUser, history]);

  const startSilentSso = useCallback(async () => {
    if (silentAttemptInProgress.current || loginInProgress.current || loginResultSeen.current) return;
    let attempted = false;
    let explicitlyLoggedOut = false;
    try {
      attempted = window.sessionStorage.getItem(SILENT_ATTEMPTED_KEY) === '1';
      explicitlyLoggedOut = window.sessionStorage.getItem(LOGOUT_MARKER_KEY) === '1';
      if (!attempted) window.sessionStorage.setItem(SILENT_ATTEMPTED_KEY, '1');
    } catch (storageError) {
      setStatus('error');
      setError('Browser session storage is unavailable.');
      return;
    }
    if (attempted || explicitlyLoggedOut) return;
    silentAttemptInProgress.current = true;
    loginInProgress.current = true;
    setStatus('authenticating');
    setError(null);
    try {
      const nonce = await requestStandaloneErpChallenge();
      window.sessionStorage.setItem(PENDING_NONCE_KEY, nonce);
      const result = await instance.ssoSilent({ scopes: ['openid', 'profile'], nonce });
      await handleLoginResult(result);
    } catch (silentError) {
      clearPendingNonce();
      loginInProgress.current = false;
      setStatus('anonymous');
      const code = silentError && (silentError.errorCode || silentError.code);
      if (['interaction_required', 'login_required', 'consent_required', 'no_account_error']
        .includes(code)) setError('Microsoft sign-in requires interaction. Please use Sign in with Microsoft.');
      else setError(authErrorMessage(silentError));
    } finally {
      silentAttemptInProgress.current = false;
      if (loginNonceInProgress.current === null) loginInProgress.current = false;
    }
  }, [handleLoginResult, instance]);

  const recoverSession = useCallback(() => {
    if (!currentUser.current || logoutPending.current) return;
    clearUser();
    setStatus('anonymous');
    setError(null);
    loginResultSeen.current = false;
    startSilentSso();
  }, [clearUser, startSilentSso]);

  useEffect(() => {
    renewExpiredSession.current = recoverSession;
    return () => { renewExpiredSession.current = null; };
  }, [recoverSession]);

  useEffect(() => subscribeToMsalLoginResult(handleLoginResult), [handleLoginResult]);

  useEffect(() => {
    if (!instance || typeof instance.addEventCallback !== 'function') return undefined;
    const callbackId = instance.addEventCallback((message) => {
      if (message.eventType === EventType.ACQUIRE_TOKEN_SUCCESS
        && message.interactionType === InteractionType.Redirect) {
        let expectedNonce = null;
        try {
          expectedNonce = window.sessionStorage.getItem(PENDING_NONCE_KEY);
        } catch (storageError) {
          return;
        }
        const result = message.payload;
        if (expectedNonce && result && result.idTokenClaims
          && result.idTokenClaims.nonce === expectedNonce) {
          handleLoginResult(result);
        }
        return;
      }
      if (message.eventType !== EventType.LOGIN_FAILURE) return;
      let hasPendingNonce = false;
      try {
        hasPendingNonce = Boolean(window.sessionStorage.getItem(PENDING_NONCE_KEY));
      } catch (storageError) {
        hasPendingNonce = true;
      }
      if (!hasPendingNonce) return;
      logAuthEvent('Microsoft redirect login failed or was cancelled');
      loginResultSeen.current = true;
      loginInProgress.current = false;
      clearPendingNonce();
      setStatus('anonymous');
      setError('Microsoft sign-in was cancelled or could not be completed.');
    });
    return () => {
      if (callbackId) instance.removeEventCallback(callbackId);
    };
  }, [handleLoginResult, instance]);

  useEffect(() => {
    if (inProgress !== InteractionStatus.None || restoreStarted.current
      || loginInProgress.current || loginResultSeen.current) return;
    let pendingNonce = false;
    try {
      pendingNonce = Boolean(window.sessionStorage.getItem(PENDING_NONCE_KEY));
    } catch (storageError) {
      setStatus('error');
      setError('Browser session storage is unavailable.');
      restoreStarted.current = true;
      return;
    }
    if (pendingNonce) clearPendingNonce();
    restoreStarted.current = true;
    restoreSession().then((result) => {
      if (result === 'unauthenticated' && mounted.current) return startSilentSso();
      return null;
    });
  }, [inProgress, restoreSession, startSilentSso]);

  useEffect(() => subscribeToDriverAuthorizationFailure((httpStatus) => {
    if (httpStatus === 401) {
      recoverSession();
      return;
    }
    if (httpStatus === 403 && currentUser.current) {
      const current = { ...currentUser.current, permissions: [] };
      currentUser.current = current;
      setUser(current);
      restoreStandaloneErpProfile().then((profile) => {
        if (mounted.current) acceptProfile(profile);
      }).catch((profileError) => {
        if (!mounted.current) return;
        if (profileError.status === 401 || profileError.status === 404) {
          clearUser();
          setStatus('anonymous');
          setError(null);
        }
      });
    }
  }), [acceptProfile, clearUser, recoverSession]);

  useEffect(() => {
    const refreshVisibleSession = () => {
      if (document.visibilityState !== 'visible' || !currentUser.current) return;
      const now = Date.now();
      if (now - lastVisibilityRefreshAt.current < 30000) return;
      lastVisibilityRefreshAt.current = now;
      refreshProfile();
    };
    document.addEventListener('visibilitychange', refreshVisibleSession);
    return () => document.removeEventListener('visibilitychange', refreshVisibleSession);
  }, [refreshProfile]);

  const retryRestore = useCallback(() => {
    restoreStarted.current = true;
    loginResultSeen.current = false;
    setError(null);
    return restoreSession();
  }, [restoreSession]);

  const logout = useCallback(async () => {
    if (!currentUser.current) return false;
    logoutPending.current = true;
    setStatus('logging-out');
    try {
      await logoutStandaloneErpSession(currentUser.current.csrfToken);
    } catch (logoutError) {
      logoutPending.current = false;
      if (!mounted.current) throw logoutError;
      setStatus('authenticated');
      setError('ERP could not confirm logout. You remain signed in; please try again.');
      throw logoutError;
    }
    if (!mounted.current) return true;
    clearPendingNonce();
    try {
      window.sessionStorage.setItem(LOGOUT_MARKER_KEY, '1');
      window.sessionStorage.removeItem(SILENT_ATTEMPTED_KEY);
    } catch (storageError) { /* logout remains complete if storage is unavailable */ }
    clearAuthReturnPath();
    clearUser();
    setError(null);
    setStatus('anonymous');
    history.replace('/login');
    return true;
  }, [clearUser, history]);

  const value = useMemo(() => ({
    user,
    status,
    error,
    startLogin,
    restoreSession: retryRestore,
    refreshProfile,
    getCurrentProfile,
    getProfileRevision,
    logout
  }), [user, status, error, startLogin, retryRestore, refreshProfile,
    getCurrentProfile, getProfileRevision, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

StandaloneErpAuthProvider.propTypes = {
  children: PropTypes.node.isRequired
};

export const useStandaloneErpAuth = () => useContext(AuthContext);
