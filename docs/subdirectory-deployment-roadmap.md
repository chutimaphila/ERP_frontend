# Same-origin subdirectory deployment roadmap

## Frontend artifact deployment automation

Frontend build delivery is automated by [`scripts/deploy.ps1`](../scripts/deploy.ps1) using explicit FTPS, a dry-run default, local backups and index-last upload. The configured target is `https://kpattgroup.com/new-erp`; the supplied FTP `/` to physical web-root mapping still requires IT/hosting confirmation. This automation does not change backend routing or root `.htaccess`.

## Confirmed URL architecture

- Frontend: `https://kpattgroup.com/new-erp`
- Backend API: `https://kpattgroup.com/new-erp/api/`
- Existing ERP: `https://kpattgroup.com/`
- Existing ERP API: `https://kpattgroup.com/api/`
- Existing KPATT API: `https://kpattgroup.com/api_kpatt/`

The frontend and backend share the `kpattgroup.com` origin. Do not create a subdomain or replace either existing API route tree.

## Production branch and release workflow

`main` is the exclusive production deployment branch for both `E:\ERP_frontend` and `E:\ERP_backend`. Deployment preparation and implementation must happen on feature branches. Complete code review, regression testing, and production compatibility verification before proposing a merge into `main`.

After review, merge only the approved deployment changes into `main`. Generate final production artifacts only from the approved `main` revision. Do not bring unrelated features or unfinished modules into the deployment branch. Preserve the existing `v1.0.0-rc.2` tags. Branch creation and review do not authorize a merge, commit, push, or deployment; each of those actions requires explicit project-owner approval.

The production source of truth is `main`, while this roadmap and in-progress changes may live on feature branches. A build created on a feature branch for temporary verification is not a final production artifact.

## Phase status

### Phase 3A — Frontend subdirectory compatibility

The frontend uses CRA `PUBLIC_URL` as the single build-time application base path. React Router receives that path as its basename, and application-owned static asset URLs are resolved beneath it. With no `PUBLIC_URL`, local development continues to use `/`.

The coordinated Phase 3D API client uses the frontend subdirectory as its Axios base path while retaining endpoint routes as `/api/...`. Local development keeps an empty base URL, so requests remain `/api/...`; Production combines the validated origin and `/new-erp` base with those routes, producing `/new-erp/api/...`.

### Phase 3D — Coordinated API prefix integration

Frontend API configuration is coordinated with the Backend entrypoint. Production requires `PUBLIC_URL=/new-erp`, an HTTPS API origin matching the MSAL frontend origin, and a redirect URI under `/new-erp`. Backend dispatch maps public `/new-erp/api/...` to the existing `/api/...` allowlist. API endpoint definitions, query parameters, response schemas, `withCredentials`, and binary requests remain unchanged.

### Routing precedence

| Priority | Request path | Required handler/result |
|---|---|---|
| 1 | `/new-erp/api/...` | Backend entrypoint; allowlisted routes dispatch, unknown routes return JSON 404. Never use the SPA fallback. |
| 2 | `/new-erp/static/...` and existing files | Serve the matching static file; do not rewrite to the SPA. |
| 3 | `/new-erp/login`, `/new-erp/app/...` and other frontend routes | Serve Frontend `index.html` for BrowserRouter navigation/refresh. |
| 4 | Existing `/api/...` | Preserve the existing ERP API handler. |
| 5 | Existing `/api_kpatt/...` | Preserve the existing KPATT API handler. |

This is the required routing order, not an installed Apache/Nginx configuration. IT must verify how DirectAdmin implements it and test that API errors are never returned as HTML.

## Server configuration requirements

The DirectAdmin web-server technology and effective configuration are not established by the repository. Before deployment, IT must verify whether Apache, Nginx, or a proxy is serving the domain and implement rules appropriate to that actual stack.

- Serve only the Frontend production build from `/domains/kpattgroup.com/public_html/new-erp/`.
- Route `/new-erp/api/...` to a narrow Backend entry point whose source, Composer dependencies, credentials, and runtime data remain outside the public web root.
- Preserve the existing `/api/...` and `/api_kpatt/...` routing and confirm precedence so `/new-erp/api/...` cannot shadow either route tree.
- Apply SPA fallback only to Frontend document routes under `/new-erp/`; exclude `/new-erp/api/`, existing APIs, static assets, and missing files from the fallback.
- Prevent the Frontend fallback from handling API errors or non-GET API requests.
- Scope Backend session cookies so they do not collide with the existing ERP session. Confirm cookie name, path, domain, SameSite, Secure, and CSRF behavior with IT and the existing ERP owner.
- Keep secrets, PHP source internals, session storage, logs, and JWKS cache outside public access.

Do not assume `.htaccess` is honored or that PHP-FPM is available until the DirectAdmin configuration is inspected.

## Remaining deployment phases

1. Have IT configure and review DirectAdmin routing, PHP-FPM runtime, private directories, cookie/session isolation, TLS, and CORS/CSRF behavior.
2. Verify the integrated same-origin routes and authentication flow on an approved non-production environment.
3. Complete regression/security review and confirm production compatibility for both repositories.
4. After explicit approval, merge the reviewed deployment changes into `main`; generate final deployment artifacts only from `main`.
5. Back up the current deployment, deploy with a documented rollback point, and have IT perform Production deployment, smoke testing, and UAT.

## Unresolved blockers

- DirectAdmin web-server type/version, rewrite support, PHP SAPI/version/extensions, and routing ownership.
- Actual DirectAdmin mapping from `/new-erp/api/` to the private Backend entrypoint without changing existing `/api/` and `/api_kpatt/` behavior.
- Backend production authentication/eligibility and employee-file integration approvals.
- Session cookie and CSRF isolation from the existing ERP.
- Approved Microsoft Entra redirect URI for `https://kpattgroup.com/new-erp`.
- Production database grants, protected configuration delivery, logs/cache/session paths, monitoring, backup, rollback owner, and UAT acceptance.
