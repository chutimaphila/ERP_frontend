import { useCallback, useMemo } from 'react';
import {
  developmentAuthEnabled, localMsalAuthEnabled, productionErpAuthEnabled
} from 'src/auth/developmentAuth';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { DRIVER_SENSITIVE_READ_PERMISSION } from 'src/utils/permissions';

/**
 * Refreshes the existing authenticated profile before sensitive Driver Information
 * operations. A null result means the caller must fail closed.
 */
export default function useDriverPermissionFreshness() {
  const { user, profileReady } = useNavigationProfile();
  const standaloneAuth = useStandaloneErpAuth();
  const localProfile = useLocalAccountProfile();
  let refreshProfile = null;
  let readCurrentProfile = null;
  let readCurrentIdentity = null;
  let readProfileRevision = null;
  if (productionErpAuthEnabled) {
    refreshProfile = standaloneAuth.refreshProfile;
    readCurrentProfile = standaloneAuth.getCurrentProfile;
    readProfileRevision = standaloneAuth.getProfileRevision;
  } else if (localMsalAuthEnabled) {
    refreshProfile = localProfile.refreshProfile;
    readCurrentProfile = localProfile.getCurrentProfile;
    readCurrentIdentity = localProfile.getCurrentIdentity;
    readProfileRevision = localProfile.getProfileRevision;
  }
  const developmentProfile = useMemo(() => {
    if (!developmentAuthEnabled || !profileReady || !user) return null;
    const permissions = Array.isArray(user.permissions)
      ? user.permissions.filter((permission) => permission !== DRIVER_SENSITIVE_READ_PERMISSION)
      : [];
    return { ...user, permissions };
  }, [profileReady, user]);

  const refreshPermissions = useCallback(async () => {
    // The existing development bypass has no authenticated Backend profile; it can
    // retain only its local general-read permission and can never enable sensitive access.
    if (developmentAuthEnabled) return developmentProfile;
    if (!profileReady || typeof refreshProfile !== 'function') return null;
    return refreshProfile();
  }, [developmentProfile, profileReady, refreshProfile]);

  const getCurrentProfile = useCallback(() => {
    if (developmentAuthEnabled) return developmentProfile;
    if (typeof readCurrentProfile !== 'function') return null;
    return readCurrentProfile();
  }, [developmentProfile, readCurrentProfile]);

  const getCurrentIdentity = useCallback(() => {
    if (developmentAuthEnabled) return null;
    if (productionErpAuthEnabled) {
      const profile = typeof readCurrentProfile === 'function' ? readCurrentProfile() : null;
      return profile && profile.id != null ? `erp:${String(profile.id)}` : null;
    }
    const identity = typeof readCurrentIdentity === 'function' ? readCurrentIdentity() : null;
    return identity ? `local:${identity}` : null;
  }, [readCurrentIdentity, readCurrentProfile]);

  const getProfileRevision = useCallback(() => {
    if (developmentAuthEnabled) return 0;
    return typeof readProfileRevision === 'function' ? readProfileRevision() : null;
  }, [readProfileRevision]);

  return {
    user,
    profileReady,
    refreshPermissions,
    getCurrentProfile,
    getCurrentIdentity,
    getProfileRevision
  };
}
