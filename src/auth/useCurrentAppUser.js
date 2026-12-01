import { useSelector } from 'react-redux';
import { localMsalAuthEnabled, productionErpAuthEnabled } from 'src/auth/developmentAuth';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';

export default function useCurrentAppUser() {
  const account = useSelector((state) => state.account);
  const localProfile = useLocalAccountProfile();
  const erpAuth = useStandaloneErpAuth();

  if (productionErpAuthEnabled) return erpAuth.user;
  if (localMsalAuthEnabled) return localProfile.profile;
  return account.user;
}
