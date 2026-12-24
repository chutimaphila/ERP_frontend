import { localMsalAuthEnabled, productionErpAuthEnabled } from 'src/auth/developmentAuth';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';

/** The signed-in session's CSRF token (needed by every POST), or null. */
export default function useCsrfToken() {
  const localProfile = useLocalAccountProfile();
  const erpAuth = useStandaloneErpAuth();
  let currentUser = null;
  if (productionErpAuthEnabled) currentUser = erpAuth.user;
  else if (localMsalAuthEnabled) currentUser = localProfile.profile;
  return currentUser && typeof currentUser.csrfToken === 'string' ? currentUser.csrfToken : null;
}
