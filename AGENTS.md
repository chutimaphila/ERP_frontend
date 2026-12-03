# ERP Frontend — AGENTS.md

## ERP application modules

- ERP is one application with three business modules: SAFE-OP, Vehicle Inspection, and K-PATT + KPI.
- Shared frontend/backend infrastructure, authentication, authorization, layout, and configuration belong to the ERP application. Keep each module's business logic isolated.
- SAFE-OP remains an existing module. Preserve its routes, Driver Information behavior, and `driver.read` permission contract.
- Vehicle Inspection is an active ERP module under `src/views/vehicleInspection/`. Preserve the official `vehicle.read` route and keep its real lookup API separate from the development-only mock workflow preview. Inspection round management, the 32-item checklist, drafts, and completed workflow results in the preview are synthetic and in-memory only; never present them as persisted ERP transactions or activate mock behavior in production. Backend persistence and production workflow activation remain out of scope.
- K-PATT + KPI is planned and has no implementation scope yet.
- Do not use SAFE-OP endpoints, business rules, or `driver.read` permission to implement Vehicle Inspection.

## Scope and stack

This repository contains the ERP frontend, including SAFE-OP, Vehicle Inspection, and planned K-PATT + KPI modules. Backend authentication, ERP access and database operations belong to the backend repository.

Established stack before repository separation (verify against package.json and lock file): React 16.13.1, react-scripts 3.4.4 resolved by the current lock file (the package manifest range begins at 3.4.1; Create React App), Node.js 16.20.2, npm 8.19.4, Material Kit Pro React, Redux, React Router, @azure/msal-browser 2.39.0 and @azure/msal-react 1.5.13. Do not upgrade without approval.

## Engineering workflow

- Communicate with the user in Thai; keep source code, identifiers and comments in English unless existing conventions differ.
- Act as a Senior Software Engineer and Technical Lead: investigate, plan, implement, debug and verify actual code, not merely suggest snippets.
- Before changes, inspect applicable AGENTS.md files, Git status, relevant source, non-secret configuration, dependency versions, integration contracts and potential side effects. Do not scan unrelated directories or dependency trees unnecessarily.
- Never assume a file, class, endpoint, schema or business rule exists. Distinguish verified facts, assumptions and recommendations. Investigation-only tasks must not modify files.
- Before significant implementation, explain the approach, affected files and risks. Ask when essential requirements are missing.
- Preserve existing architecture, conventions, functionality and compatibility. Keep changes modular, reusable and focused. Avoid duplicated logic, unrelated refactoring and unnecessary dependencies. Do not upgrade frameworks or silently change business rules.
- Do not modify the other repository as part of a local task. If a cross-repository contract change is needed, report the impact and obtain approval before changing it. Do not assume the other repository is accessible.

## Security and permissions

- Consider SQL injection, XSS, CSRF, broken access control, authentication, authorization, sensitive data exposure, file upload and session security as applicable.
- Never hardcode credentials or read, print, copy or expose secret values from actual .env files. Inspect .env.example and configuration code instead. Never log real tokens, private keys or sensitive company data.
- Use least privilege. Do not bypass sandbox or filesystem controls, elevate privileges, change production settings, deploy, delete files or perform destructive operations without approval. Investigate permission failures and report blockers.
- Ask before introducing significant dependencies. Never overwrite existing work without understanding it.

## Git and verification

- Check Git status before significant work; preserve tracked, staged and untracked user changes. Review the final diff and relevant untracked files.
- Never discard changes, force push or rewrite history without explicit approval (force push is prohibited). Do not commit unless requested; stage only approved files and review staged scope. Never commit .env, credentials, sensitive company data, generated caches or installed dependencies.
- Run relevant syntax checks, automated tests, integration checks and regression checks. Record actual commands, results and exit codes. Never claim unexecuted tests passed. Report blocked checks explicitly.
- After each task report: implementation summary, created and modified files, technical decisions, executed tests/results, limitations and suggested next steps.
- Correctness and safety take priority over speed: understand before modifying, plan significant changes, test and verify before reporting completion.

## Frontend engineering

- Follow the existing UI framework, routing, state management and design system. Build reusable responsive components and separate UI from business logic and API transport.
- Handle loading, empty, success and error states; validate forms, avoid unnecessary re-rendering and new UI libraries without approval.
- Inspect existing API clients, environment variable names and actual backend contracts. Preserve Driver Search, Driver Get and CSV Export behavior. Do not invent endpoints or response fields.
- Frontend validation and route guards improve UX but are not security boundaries. Backend authorization is authoritative. Never connect directly to ERP databases or expose server credentials in the browser.
- Run relevant existing tests and frontend build using the repository's installed versions and scripts. Do not silently change lock files or build configuration.

## Microsoft 365 authentication

- Preserve existing MSAL configuration and provider integration. Verify actual redirect URI registration and configuration before live sign-in testing.
- Follow the agreed backend challenge/login/session contract when available. Do not treat client-decoded claims or frontend roles as trusted identity or authorization.
- Do not store ERP access tokens in LocalStorage or expose them to browser code. Do not change MSAL's own cache policy without reviewing the existing configuration and obtaining approval for significant changes.
- Preserve the development-only login bypass; never create fake ERP tokens or authenticated PHP sessions. Logout must clear simulated authentication state.
- Use the agreed cookie/credentials and CSRF contract for backend requests once implemented. Do not invent a session endpoint or assume cookie policy is finalized.
- Keep Microsoft SPA configuration public-only; never introduce a client secret into frontend configuration.

## Development checkpoint (update when status changes)

- The application is ERP. SAFE-OP remains a business module; Driver Information is a SAFE-OP feature. Existing Driver Information search, detail, employee file access and client-side export behavior must remain intact.
- Frontend Phase 4 authentication integration is implemented against Backend Phase 5C checkpoint `f948a7bdb54d7a6cb535499dd9122f9a6cfeedd2`: Production uses Microsoft ID token challenge/exchange and a Backend-managed cookie session; the Backend profile response is the source of identity and effective permissions. The browser does not persist an ERP token or derive permissions from role names.
- Local MSAL profile authentication and the development bypass remain development-only paths. Local Driver Information access continues to use Backend-provided `driver.read` permission and existing local file access behavior.
- Driver Information navigation and routes require the Backend profile permission `driver.read`. Server-side API authorization remains authoritative.
- Production authentication remains disabled by default with `STANDALONE_ERP_AUTH_ENABLED=false` and `ERP_ACCOUNT_ELIGIBILITY_POLICY=deny_all`. `mapped_user` allows a uniquely mapped ERP account without role filtering, but the verified user schema has no account-status field; require explicit IT approval before selecting it. Employee File integration remains disabled until upstream access security is verified and approved.
- Production URL/redirect URI, API origin, CORS, cookie/session topology, CSRF origin/header, and upstream employee-file access remain pending IT confirmation. Microsoft Entra configuration was not changed.
- Backend Local account profile now includes effective permissions by explicit approval, while remaining a Local profile session and not ERP authentication. Backend PHP CLI `REQUEST_METHOD` warning remains a Phase 5 review item.
- Known limitations: PHP 8.1/Linux runtime compatibility and Production authentication have not been verified. Preserve dependency versions; no dependency upgrade is part of Phase 4.
## Repository Boundary

- Expected repository root: E:\ERP_frontend
- This repository contains frontend code only.
- Verify the Git repository root before modifying files.
- Do not modify E:\ERP_backend or E:\safety-officer.
- Stop and report if the repository root is incorrect.
- Never discard existing uncommitted changes.

## Vehicle Inspection Responsive Design Requirements

- All Vehicle Inspection views must support desktop, tablet, and mobile devices.
- Preserve existing ERP responsive behavior and use the existing Material UI v4 theme breakpoints, spacing, layouts, and shared components.
- Follow a mobile-first approach for field inspection workflows.
- Forms, filters, tables, and cards must adapt to available screen width; use responsive tables or mobile card layouts for record lists.
- Inputs and action buttons must be touch-friendly, with full-width actions on narrow screens when appropriate.
- Prevent unintended page-level horizontal overflow and ensure long Thai text wraps without clipping or breaking the layout.
- Loading, empty, success, and error states must remain readable and responsive.
- Verify responsive behavior at representative mobile, tablet, and desktop widths before committing UI changes.
- Do not modify shared ERP layout or introduce regressions to SAFE-OP or existing ERP layouts without approval.
