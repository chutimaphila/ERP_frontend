import { PublicClientApplication } from '@azure/msal-browser';
import {
  MSAL_CLIENT_ID as clientId,
  MSAL_TENANT_ID as tenantId,
  MSAL_REDIRECT_URI as redirectUri,
  MSAL_CONFIGURATION
} from 'src/config';

export const msalConfigured = MSAL_CONFIGURATION.configured;

export const msalInstance = msalConfigured
  ? new PublicClientApplication({
    auth: {
      clientId,
      authority: `https://login.microsoftonline.com/${tenantId}`,
      redirectUri
    }
  })
  : null;
