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
import { IS_DEVELOPMENT } from 'src/config';
import { useMsal } from '@azure/msal-react';
import { subscribeToMsalLoginResult } from 'src/auth/msalLoginResultBridge';
import {
  beginAccountProfileReauthentication,
  exchangeAccountIdToken,
  logoutAccountProfile,
  restoreAccountProfile
} from 'src/services/localAccountProfileService';

const ProfileContext = createContext({ profile: null, status: 'loading', error: null });
const nonceKey = 'safeop.local-profile.pending-nonce';
const identityKey = (account) => (
  account ? `${account.homeAccountId || ''}:${account.localAccountId || ''}:${account.tenantId || ''}` : ''
);

export function LocalAccountProfileProvider({ children }) {
  const { instance, accounts, inProgress } = useMsal();
  const [profile, setProfile] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const handledResults = useRef(new Set());
  const activeIdentity = identityKey(instance.getActiveAccount());
  const profileIdentity = useRef('');
  const profileExchangeIdentity = useRef('');
  const mounted = useRef(false);
  const currentProfile = useRef(null);
  const profileRevision = useRef(0);
  const profileRefreshPromise = useRef(null);
  const lastVisibilityRefreshAt = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const clearProfile = useCallback(() => {
    profileRevision.current += 1;
    profileRefreshPromise.current = null;
    profileIdentity.current = '';
    currentProfile.current = null;
    setProfile(null);
    setError(null);
  }, []);

  const acceptProfile = useCallback((nextProfile, identity) => {
    profileRevision.current += 1;
    profileRefreshPromise.current = null;
    currentProfile.current = nextProfile;
    profileIdentity.current = identity;
    setProfile(nextProfile);
    setStatus('ready');
    setError(null);
  }, []);

  const refreshProfile = useCallback(() => {
    const identity = identityKey(instance.getActiveAccount());
    if (!mounted.current || !identity || identity !== profileIdentity.current
      || !currentProfile.current || status !== 'ready') return Promise.resolve(null);
    if (profileRefreshPromise.current) return profileRefreshPromise.current;
    const requestedRevision = profileRevision.current;
    const refreshPromise = restoreAccountProfile().then((nextProfile) => {
      if (!mounted.current || profileRevision.current !== requestedRevision
        || identityKey(instance.getActiveAccount()) !== identity) return null;
      acceptProfile(nextProfile, identity);
      return nextProfile;
    }).catch((requestError) => {
      if (!mounted.current || profileRevision.current !== requestedRevision
        || identityKey(instance.getActiveAccount()) !== identity) return null;
      const statusCode = requestError.response && requestError.response.status;
      if (statusCode === 401 || statusCode === 404) {
        clearProfile();
        setStatus(statusCode === 401 ? 'expired' : 'missing');
      }
      // Preserve the current profile on transient failures, but callers must fail closed.
      return null;
    }).finally(() => {
      if (profileRefreshPromise.current === refreshPromise) profileRefreshPromise.current = null;
    });
    profileRefreshPromise.current = refreshPromise;
    return refreshPromise;
  }, [acceptProfile, clearProfile, instance, status]);

  const getCurrentProfile = useCallback(() => currentProfile.current, []);
  const getCurrentIdentity = useCallback(() => profileIdentity.current || null, []);
  const getProfileRevision = useCallback(() => profileRevision.current, []);

  useEffect(() => subscribeToMsalLoginResult((result) => {
    if (IS_DEVELOPMENT) {
      // eslint-disable-next-line no-console
      console.info('[SAFE-OP] MSAL LOGIN_SUCCESS received');
    }
    if (!result || !result.idToken || !result.account || !result.idTokenClaims) {
      setStatus('error');
      setError('Microsoft sign in did not return a usable account profile.');
      return;
    }
    const resultKey = `${result.uniqueId || result.account.homeAccountId}:${result.idTokenClaims.nonce || ''}`;
    if (handledResults.current.has(resultKey)) return;
    let nonce;
    try {
      nonce = window.sessionStorage.getItem(nonceKey);
      window.sessionStorage.removeItem(nonceKey);
    } catch (storageError) {
      setStatus('error');
      setError('Unable to complete Microsoft sign in.');
      return;
    }
    if (!nonce || result.idTokenClaims.nonce !== nonce || !result.idTokenClaims.email) {
      setStatus('error');
      setError('Microsoft sign in did not return a usable account profile.');
      return;
    }
    handledResults.current.add(resultKey);
    const identity = identityKey(result.account);
    profileExchangeIdentity.current = identity;
    clearProfile();
    setStatus('loading');
    if (IS_DEVELOPMENT) {
      // eslint-disable-next-line no-console
      console.info('[SAFE-OP] Profile exchange started');
    }
    exchangeAccountIdToken(result.idToken).then((nextProfile) => {
      if (!mounted.current || identityKey(instance.getActiveAccount()) !== identity) return;
      acceptProfile(nextProfile, identity);
    }).catch((requestError) => {
      if (IS_DEVELOPMENT) {
        // eslint-disable-next-line no-console
        console.error('[SAFE-OP] Profile exchange failed', {
          httpStatus: requestError.httpStatus || null,
          errorCode: requestError.errorCode || 'PROFILE_EXCHANGE_ERROR'
        });
      }
      if (!mounted.current || identityKey(instance.getActiveAccount()) !== identity) return;
      const statusCode = requestError.response && requestError.response.status;
      let errorMessage = 'ไม่สามารถโหลดข้อมูลบัญชีได้ กรุณาลองเข้าสู่ระบบใหม่';
      if (statusCode === 409) errorMessage = 'บัญชีผู้ใช้มีข้อมูลซ้ำ กรุณาติดต่อผู้ดูแลระบบ';
      if (statusCode === 422) errorMessage = 'บัญชี Microsoft ไม่มี email claim ที่ระบบต้องใช้';
      setError(errorMessage);
      setStatus('error');
    });
  }), [acceptProfile, clearProfile, instance]);

  useEffect(() => {
    if (inProgress !== 'none') return undefined;
    const account = instance.getActiveAccount();
    const identity = identityKey(account);
    if (!identity) {
      profileExchangeIdentity.current = '';
      clearProfile();
      setStatus(accounts.length > 1 ? 'ambiguous' : 'anonymous');
      return undefined;
    }
    if (profileExchangeIdentity.current && profileExchangeIdentity.current !== identity) {
      profileExchangeIdentity.current = '';
    }
    if (profileExchangeIdentity.current === identity || profileIdentity.current === identity) {
      return undefined;
    }
    if (profileIdentity.current && profileIdentity.current !== identity) clearProfile();
    try {
      if (window.sessionStorage.getItem(nonceKey)) window.sessionStorage.removeItem(nonceKey);
    } catch (storageError) {
      setStatus('error');
      setError('Unable to restore account profile.');
      return undefined;
    }
    let cancelled = false;
    setStatus('loading');
    if (IS_DEVELOPMENT) {
      // eslint-disable-next-line no-console
      console.info('[SAFE-OP] Profile restore started');
    }
    restoreAccountProfile().then((nextProfile) => {
      if (cancelled || identityKey(instance.getActiveAccount()) !== identity) return;
      acceptProfile(nextProfile, identity);
    }).catch((requestError) => {
      if (cancelled) return;
      if (IS_DEVELOPMENT) {
        // eslint-disable-next-line no-console
        console.error('[SAFE-OP] Profile restore failed', {
          httpStatus: requestError.response ? requestError.response.status : null,
          errorCode: requestError.response ? `HTTP_${requestError.response.status}` : 'NETWORK_OR_CORS'
        });
      }
      if (requestError.response && requestError.response.status === 401) {
        clearProfile();
        setStatus('expired');
      } else if (requestError.response && requestError.response.status === 404) {
        clearProfile();
        setStatus('missing');
      } else {
        setStatus('error');
        setError('ไม่สามารถเชื่อมต่อบริการข้อมูลบัญชีได้');
      }
    });
    return () => { cancelled = true; };
  }, [accounts, acceptProfile, clearProfile, inProgress, instance, activeIdentity]);

  useEffect(() => {
    const refreshVisibleProfile = () => {
      if (document.visibilityState !== 'visible' || status !== 'ready') return;
      const now = Date.now();
      if (now - lastVisibilityRefreshAt.current < 30000) return;
      lastVisibilityRefreshAt.current = now;
      refreshProfile();
    };
    document.addEventListener('visibilitychange', refreshVisibleProfile);
    return () => document.removeEventListener('visibilitychange', refreshVisibleProfile);
  }, [refreshProfile, status]);

  const logout = useCallback(async () => {
    clearProfile();
    setStatus('logging-out');
    try {
      await logoutAccountProfile();
      setStatus('anonymous');
    } catch (logoutError) {
      setStatus('error');
      setError('Unable to end the account profile session.');
      throw logoutError;
    }
  }, [clearProfile]);
  const recoverSession = useCallback(async () => {
    if (status === 'reauthenticating') return;
    clearProfile();
    setStatus('reauthenticating');
    try {
      await beginAccountProfileReauthentication(instance);
    } catch (recoveryError) {
      setStatus('expired');
      setError('เซสชันหมดอายุ กรุณายืนยันตัวตนใหม่อีกครั้ง');
    }
  }, [clearProfile, instance, status]);
  const visibleProfile = profileIdentity.current === activeIdentity ? profile : null;
  const value = useMemo(() => ({
    profile: visibleProfile,
    status,
    error,
    clearProfile,
    refreshProfile,
    getCurrentProfile,
    getCurrentIdentity,
    getProfileRevision,
    logout,
    recoverSession
  }), [
    visibleProfile, status, error, clearProfile, refreshProfile,
    getCurrentProfile, getCurrentIdentity, getProfileRevision, logout, recoverSession
  ]);
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

LocalAccountProfileProvider.propTypes = { children: PropTypes.node.isRequired };

export const useLocalAccountProfile = () => useContext(ProfileContext);
