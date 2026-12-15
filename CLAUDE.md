# Frontend (React)

## Stack (verify in package.json; do not upgrade without approval)
- React 16.13.1, react-scripts (package.json ระบุ ^3.4.1, lock file และ node_modules ติดตั้ง 3.4.4), Node 16.20.2, npm 8.19.4
- Material Kit Pro React, Redux, React Router, MSAL (msal-browser 2.39.0, msal-react 1.5.13)

## Conventions
- Reuse existing components and design system; no new UI library without approval.
- Handle loading, empty, success and error states.
- Do not invent endpoints or response fields; check the backend code.
- Permissions come from the Backend profile, never from role names. Route guards are UX only.
- No ERP tokens in LocalStorage in Production. The legacy auth mode (src/services/authService.js, LegacyAuth in Auth.js) stores a mock `accessToken` there; it runs only in development without auth flags and in tests, never in a Production build. Keep it and the dev-only login bypass as is.
- Preserve Driver Information behavior (search, detail, files, export). Sensitive data requires driver.sensitive.read; export requires driver.export.
- DOCUMENT SERVICES is hidden from the sidebar on purpose.

## Deploy (only when explicitly asked)
- Production: https://kpattgroup.com/new-erp, PUBLIC_URL=/new-erp
- scripts/deploy.ps1 is dry run by default. -Deploy -ApproveProduction writes to Production.
