# Phase 4: ERP Frontend Authentication Integration

The application is branded NEWERP. SAFE-OP remains a module and Driver Information remains a SAFE-OP feature. The NEWERP dashboard is the post-login landing page. Driver Information menu and routes use the permissions returned by the trusted `/api/account/profile` response; the frontend does not grant permissions based on role names.

## Production browser configuration

ใช้ `.env.production.example` เป็น template สำหรับ Production เท่านั้น Production ใช้ Microsoft Entra app registration `TEAMKPNSYSTEM`; Local development ใช้ Development App Registration คนละชุด ตั้ง `PUBLIC_URL=/new-erp` และ `REACT_APP_SAFETY_API_URL` เป็น HTTPS origin เท่านั้น โดยต้องตรงกับ origin ของ Frontend/MSAL redirect URI; API client จะต่อ `/new-erp` ให้ก่อน endpoint `/api/...` ส่วน `REACT_APP_MSAL_REDIRECT_URI` ใช้ `https://kpattgroup.com/new-erp` โดยไม่มี slash ท้าย และต้องตรงกับ SPA redirect URI ที่ลงทะเบียนใน `TEAMKPNSYSTEM` ค่า client/tenant ID เป็น public SPA configuration ห้ามใส่ client secret หรือ ERP token ลงใน frontend build และห้ามใช้ค่า placeholder แทนค่าที่ IT อนุมัติ

Production always selects the standalone ERP cookie-session flow and ignores development auth flags. Local development continues to use the existing Local MSAL profile or explicit development bypass modes. Driver endpoints continue using canonical API paths and credentialed browser requests. This standalone deployment/authentication flow is not proof that the module has been embedded into the existing ERP; IT must confirm the deployment topology and identity/session boundary.

## Backend contract used

- `POST /api/auth/challenge` returns `data.nonce`.
- MSAL performs interactive sign-in with that nonce; the frontend sends the resulting ID token to `POST /api/auth/microsoft-login` as `id_token`.
- The frontend treats `GET /api/account/profile` as the source of ERP identity and effective permissions. The backend session cookie is HttpOnly; no ERP token is stored in browser storage.
- `POST /api/account/logout` uses the profile `csrfToken` in the configured `X-CSRF-Token` header, then MSAL logout clears the Microsoft browser account.
- Backend role policy is authoritative. `STANDALONE_ERP_AUTH_ENABLED` defaults to `false` and `ERP_ACCOUNT_ELIGIBILITY_POLICY` defaults to `deny_all`; therefore Production login is disabled by default. IT may select `mapped_user` only after approving unique ERP mapping as eligibility; the schema has no account-status field. Once enabled, any eligible mapped ERP account may authenticate, while the exact roles `Account`, `Operation`, `Marketing`, `Maintenance`, `Admin`, `AdminHR`, `Managing Director`, `Safety`, and `AdminIT` receive `driver.read`.

## Verification boundary

Build and automated tests can use synthetic configuration and mocked identity/profile responses. Do not use real Production sign-in or a real ERP identity until IT has approved account eligibility, URL/origin, cookie, CORS, CSRF and deployment settings.
