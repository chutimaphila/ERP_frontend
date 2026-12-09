# NEWERP Frontend — AGENTS.md

## Scope and stack

This repository contains the NEWERP frontend, including SAFE-OP business modules such as Driver Information and Accident Report, and Microsoft 365 sign-in UI. Backend authentication, ERP access and database operations belong to the backend repository.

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
- Driver Signature Document Scanner Phase 2C implemented local edge detection and the manual quadrilateral editor. Phase 2F removed automatic detection from the active workflow; `documentEdgeDetection.js` and its tests are retained as isolated, currently unused scanner utilities.
- Driver Signature Document Scanner Phase 2D introduced enhancement previews and output optimization. Phase 2F supersedes its combined mode and sliders with independent background and ink selections; the existing local background estimation, adaptive thresholding, transparency handling, PNG encoding, and optimizer remain in use.
- Driver Signature Document Scanner Phase 2E integration review: all 33 frontend test suites (278 tests), scanner-focused ESLint, production build, and `git diff --check` pass. Automated coverage includes synthetic image limits and pixels, detection/crop/rotation/perspective flow, enhancement modes, cancellation/stale-result cleanup, explicit draft confirmation, signature ownership workflow, and print invocation. No confirmed Phase 2E code defect was found, so scanner behavior was not changed. Live browser/device image quality, performance timings, and rendered PDF/print output remain unverified because the computer-use browser bridge is unavailable in this environment; Phase 3/4 readiness is not inferred from automated checks.
- Driver Signature Document Scanner Phase 2F UX simplification: crop starts from a valid manual inset and no longer invokes automatic document detection. Crop controls are Rotate Left, Rotate Right, and Reset; reset restores the default boundary in the current rotated orientation while preserving crop mode. Background and ink choices are independent and default to original/original. The four combinations reuse local background estimation and adaptive black-and-white thresholding; transparent output preserves ink RGB or emits black ink with alpha as selected and remains PNG. Preview work derives from the perspective-corrected base, and confirmation updates only the existing draft. Phase 2F was verified with the full frontend suite, scoped ESLint, diff check, and Node 16 production build; physical mobile UAT for this revision remains pending.
- Driver Signature Phase 3 format policy: final PNG is used for transparent output, black-and-white output, and PNG source images. JPEG is retained only for opaque original-color JPEG images. No SVG/vector conversion is used. Actual alpha in preserved original PNG input is reflected in the image metadata and checkerboard previews; handwritten canvas signatures remain transparent PNG from draft through save/apply and PDF/print.
- Driver Signature Phase 3 limits verified in source: input 50 MiB, 48 MP, 30,000 px per side; working image 2,560 px long edge; perspective base/final 1,200 px long edge; enhancement preview 900 px; backend image limit 1 MiB and 8 MP. Final optimization measures encoded Blob bytes, stops at the 50 KiB target when reachable, preserves a valid larger image below 1 MiB when needed for quality, and does not enlarge small images. The final encoded Blob is the previewed and submitted draft; Save/Apply reuse its data URI.
- Backend signature contract inspected read-only: PNG/JPEG data URI, 1 MiB decoded image, 8 MP, stored as `MEDIUMBLOB`; no API or Backend source changes were made. Actual encoded-byte measurements in a browser were not completed: the available headless Chrome/Edge processes could not initialize the GPU renderer in this environment, and no browser was exposed through the computer-use bridge. Do not report synthetic mocked encoder sizes as browser measurements.
- Phase 3 verification: 35 frontend test suites (291 tests), scoped ESLint, `git diff --check`, and the Node 16.20.2 production build passed. The build reported outdated Browserslist data; `caniuse-lite` and lock files were left unchanged. Physical mobile/browser visual verification remains pending.
- Phase 1 Shared Modules UI Foundation: the Sidebar and route configuration expose `MASTER DATA` (including the existing Driver Information route), `DOCUMENT SERVICES`, and `KPI MANAGEMENT`. Eight paths render reusable, responsive, empty placeholder pages under the existing authenticated application layout. At the Phase 1 checkpoint, no Department Modules were added, and no authentication, authorization, API, or business logic changed. Verification passed 8 suites (89 tests), scoped ESLint, `git diff --check`, and the Node 16.20.2 production build; visual browser verification was unavailable.
- Phase 2 Department Modules UI Foundation: added five Sidebar groups (`HR & GA`, `OPERATION CONTROL`, `MAINTENANCE`, `SAFETY`, and `MANAGING DIRECTOR`) with eight placeholder routes, reusing the Phase 1 placeholder page and the existing `/app` authentication guard. Repository search found no functional Maintenance Vehicle Inspection or Accident Report module to integrate, so both remain placeholders. No role or permission logic, API, authentication, or business logic was added. Verification passed 39 suites (300 tests), scoped ESLint, `git diff --check`, and the Node 16.20.2 production build; Browser QA was unavailable because no browser was exposed to the session.
- Driver Information Privacy Step 03: Sidebar-only filtering removes DOCUMENT SERVICES from every visible role while preserving its route registry. Driver Detail sensitive cards, file rows, previews and client-side personal-history generation require the effective Backend `driver.sensitive.read` permission; permission changes clear sensitive state and stale request results. Excel export requires effective `driver.export`; restricted export columns are filtered in the modal, sanitized before loading details and filtered again during HTML `.xls` generation. Regression coverage uses synthetic data. The full frontend suite passed 48 suites / 361 tests on Node.js 16.20.2 and npm 8.19.4; `npm run build` passed. The build still reports existing Step 08.2 `authReturnPath.js` lint warnings and currently says it assumes hosting at `/`, so verify production `PUBLIC_URL=/new-erp` before go-live. UI checks improve privacy but Backend authorization remains authoritative; personal-history generation remains client-side.

## Repository Boundary

- Expected repository root: E:\ERP_frontend
- This repository contains frontend code only.
- Verify the Git repository root before modifying files.
- Do not modify E:\ERP_backend or E:\safety-officer.
- Stop and report if the repository root is incorrect.
- Never discard existing uncommitted changes.

## NEWERP frontend deployment checkpoint

- Project-level product branding is NEWERP. SAFE-OP remains a business-module/API name; preserve its route, permission and authentication contracts.
- Production frontend URL and Microsoft redirect URI are `https://kpattgroup.com/new-erp` (no trailing slash). CRA `PUBLIC_URL` is `/new-erp`; `REACT_APP_SAFETY_API_URL` is the HTTPS origin `https://kpattgroup.com`. The API client appends `/new-erp` and canonical `/api/...` paths.
- Use `scripts/deploy.ps1`, `scripts/deploy.security.psm1` and `scripts/deploy.config.json` for explicit FTPS only. The script loads a current-user DPAPI encrypted password into a `SecureString`, validates TLS certificates and FTP virtual home `/`, uses a fixed artifact allowlist, runs tests/build from validated process environment values, checks the compiled public configuration and emits a SHA-256 deployment manifest.
- Deployment defaults to dry run. Production writes require both `-Deploy -ApproveProduction`; existing build files are downloaded to local backups before overwrite, static artifacts upload before `index.html`, and remote files are never automatically deleted. Build output only is eligible for upload.
- Connection testing is read-only: `powershell -File scripts/deploy.ps1 -TestConnection`. Automation checks: `powershell -File scripts/test-deploy.ps1`.
- Do not commit local deployment backups or logs. Never put credentials or `.env` files in the deployment manifest or upload set.
- A successful build or FTPS connection does not approve production go-live, Microsoft registration, backend routing, or API/session behavior; confirm those separately with IT.
