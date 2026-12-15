import useCurrentAppUser from 'src/auth/useCurrentAppUser';
import { localMsalAuthEnabled, productionErpAuthEnabled } from 'src/auth/developmentAuth';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';

export default function useNavigationProfile() {
  const user = useCurrentAppUser();
  const localProfile = useLocalAccountProfile();
  const erpAuth = useStandaloneErpAuth();

  let profileReady = Boolean(user);
  if (productionErpAuthEnabled) {
    profileReady = erpAuth.status === 'authenticated' && Boolean(erpAuth.user);
  } else if (localMsalAuthEnabled) {
    profileReady = localProfile.status === 'ready' && Boolean(localProfile.profile);
  }

  return {
    user: profileReady ? user : null,
    profileReady
  };
}
