import { localMsalAuthEnabled, productionErpAuthEnabled } from 'src/auth/developmentAuth';
import useCurrentAppUser from 'src/auth/useCurrentAppUser';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';
import {
  canApproveVehicleRegistration, canReceiveVehicleRegistration, canWriteVehicleInspection
} from 'src/utils/permissions';

/**
 * CSRF token for POSTs and whether the user may change inspection data.
 * canWrite only hides buttons; the backend enforces vehicle_inspection.write.
 */
export default function useInspectionSession() {
  const user = useCurrentAppUser();
  const localProfile = useLocalAccountProfile();
  const erpAuth = useStandaloneErpAuth();
  let sessionUser = null;
  if (productionErpAuthEnabled) sessionUser = erpAuth.user;
  else if (localMsalAuthEnabled) sessionUser = localProfile.profile;
  return {
    csrfToken: sessionUser && typeof sessionUser.csrfToken === 'string' ? sessionUser.csrfToken : null,
    canWrite: canWriteVehicleInspection(user),
    canReceive: canReceiveVehicleRegistration(user),
    canApprove: canApproveVehicleRegistration(user)
  };
}
