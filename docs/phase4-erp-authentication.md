# Phase 4: ERP Frontend Authentication Integration

The application is branded ERP. SAFE-OP remains a module and Driver Information remains a SAFE-OP feature. The ERP dashboard is the post-login landing page. Driver Information menu and routes use the permissions returned by the trusted `/api/account/profile` response; the frontend does not grant permissions based on role names.

## Production browser configuration

Use `.env.production.example` as a template. `REACT_APP_SAFETY_API_URL` must be the approved HTTPS API origin, and `REACT_APP_MSAL_REDIRECT_URI` must be the final HTTPS ERP frontend origin registered by IT. The example leaves both values blank pending IT confirmation. The client and tenant IDs are public SPA configuration. Never add a client secret or ERP token to the frontend build.

Production always selects the standalone ERP cookie-session flow and ignores development auth flags. Local development continues to use the existing MSAL profile or explicit development bypass modes. Driver endpoints continue using the existing API paths and credentialed browser requests.

## Backend contract used

- `POST /api/auth/challenge` returns `data.nonce`.
- MSAL performs interactive sign-in with that nonce; the frontend sends the resulting ID token to `POST /api/auth/microsoft-login` as `id_token`.
- The frontend treats `GET /api/account/profile` as the source of ERP identity and effective permissions. The backend session cookie is HttpOnly; no ERP token is stored in browser storage.
- `POST /api/account/logout` uses the profile `csrfToken` in the configured `X-CSRF-Token` header, then MSAL logout clears the Microsoft browser account.
- Backend role policy is authoritative. Current production eligibility policy denies every account, so successful Production login and Driver Information access are not enabled by this frontend integration.

## Verification boundary

Build and automated tests can use synthetic configuration and mocked identity/profile responses. Do not use real Production sign-in or a real ERP identity until IT has approved account eligibility, URL/origin, cookie, CORS, CSRF and deployment settings.