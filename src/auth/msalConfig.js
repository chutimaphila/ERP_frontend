import { PublicClientApplication } from '@azure/msal-browser';

const clientId = process.env.REACT_APP_MSAL_CLIENT_ID;
const tenantId = process.env.REACT_APP_MSAL_TENANT_ID;
const redirectUri = process.env.REACT_APP_MSAL_REDIRECT_URI;

export const msalConfigured = Boolean(clientId && tenantId && redirectUri);

export const msalInstance = msalConfigured
  ? new PublicClientApplication({
      auth: {
        clientId,
        authority: `https://login.microsoftonline.com/${tenantId}`,
        redirectUri
      }
    })
  : null;
