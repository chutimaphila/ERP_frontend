# NEWERP Frontend FTPS Deployment

The frontend publishes only the Create React App `build/` output to `https://kpattgroup.com/new-erp`. The configured FTP directory `/` maps to `/home/kpattgroup/domains/kpattgroup.com/public_html/new-erp/`. The script never changes server routing or `.htaccess`.

## Prerequisites

- Windows PowerShell 5.1 or later, Node.js 16.20.2, npm 8.19.4, installed frontend dependencies, and WinSCP .NET Assembly. Node installations are resolved from `nodeInstallationCandidates` in `deploy.config.json`, so an inactive nvm shim does not select a different runtime.
- The task requested `react-scripts` 3.4.1. The lockfile-resolved version is 3.4.4 (React is 16.13.1); the Step 07 build passed under 3.4.4, but the requested 3.4.1 toolchain is not verified. Do not treat that mismatch as Production approval.
- Production builds use the explicit process environment only. `PUBLIC_URL` is fixed to `/new-erp`; the app base path, API base `https://kpattgroup.com`, and Microsoft redirect path are checked before build and in the compiled JavaScript. Both development authentication flags must be `false`. `.env`, `.env.local`, `.env.production`, `.env.production.local`, `.env.development*` and `.env.test*` files stop the production build before CRA loads dotenv values. `.env.example` and `.env.production.example` are documentation templates and are not loaded.

Set the approved public Microsoft client and tenant IDs in the current PowerShell process. Do not put them in repository dotenv files. The verifier rejects angle-bracket placeholders:

```powershell
$env:PUBLIC_URL = '/new-erp'
$env:REACT_APP_SAFETY_API_URL = 'https://kpattgroup.com'
$env:REACT_APP_MSAL_CLIENT_ID = '<IT-approved client UUID>'
$env:REACT_APP_MSAL_TENANT_ID = '<IT-approved tenant UUID>'
$env:REACT_APP_MSAL_REDIRECT_URI = 'https://kpattgroup.com/new-erp'
$env:REACT_APP_DEV_MSAL_AUTH = 'false'
$env:REACT_APP_DEV_AUTH_BYPASS = 'false'
$env:REACT_APP_AUTH_CSRF_HEADER = 'X-CSRF-Token'
```
- A password file provisioned for the same Windows user with DPAPI. Create/update it interactively without putting the password in command history:

  ```powershell
  $credentialPath = Join-Path $env:LOCALAPPDATA 'KPATT-Deploy\frontend.credential'
  New-Item -ItemType Directory -Force (Split-Path $credentialPath) | Out-Null
  Read-Host 'FTPS password' -AsSecureString |
    ConvertFrom-SecureString |
    Set-Content -LiteralPath $credentialPath -NoNewline
  ```

The file can only be decrypted under the same Windows user/DPAPI context. It is not a plaintext password. Never print its contents or commit it. WinSCP uses explicit FTPS on port 21 and its normal TLS certificate validation; certificate errors stop the operation. A read-only connection also stops unless the server reports the FTP virtual home as `/`.

## Validate and preview

Run the local automation checks and the deployment script. The normal invocation runs the project tests and production build, verifies the compiled public configuration, writes a SHA-256 manifest under ignored `deployment-logs/`, opens FTPS read-only, and prints a remote plan without changing remote files:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/test-deploy.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/deploy.ps1
```

Read-only FTPS connectivity and four allowlisted frontend root markers can be checked independently (no directory listing, build, or upload):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/deploy.ps1 -TestConnection
```

Both deployment switches are required for production writes. The script still runs tests and build:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/deploy.ps1 -Deploy -ApproveProduction
```

Tests and build cannot be skipped by this script.

The Step 07 artifact has 28 allowlisted files and its exact paths, sizes, SHA-256 values, destinations and release version are recorded in the generated release manifest. Remote `upload` versus `backup then overwrite` actions are determined by the read-only FTPS existence check. The plan permits only those actions for the approved manifest paths, uploads immutable assets before `index.html`, and never deletes old assets. Review the exact plan before production approval.

## Backup, ordering, and rollback

Before any upload, the script downloads each remote artifact that will be overwritten to `deployment-backups/<UTC run id>/`, preserving relative paths. New immutable CRA hashed assets are uploaded first; `index.html` is uploaded last. Existing hashed assets are retained and remote files are never deleted. The app currently calls `serviceWorker.unregister()`; if a service worker artifact appears in a future build, it is treated as a normal asset and uploaded before `index.html`.

The manifest records build runtime, relative artifact paths, byte sizes and SHA-256 hashes. It excludes source maps and rejects protected/runtime paths. The upload set comes only from `build/`; API trees, `.htaccess`, environment files, source directories, credentials, `node_modules`, `.git`, and server runtime files are not deployable. Deployment logs do not include credential contents or session protocol logs.

If an upload fails, `index.html` has not been switched unless the failure happened during its final transfer. Review the logged completed files, restore any overwritten artifacts from the matching local backup using the approved hosting procedure, then upload the known-good `index.html` last. Do not delete old assets as routine cleanup: they may still be referenced by open browser tabs or cached HTML.

## Operational limits

The account's server-side mapping from FTP `/` to the configured physical root must be confirmed by hosting/IT; FTP `PWD` alone cannot prove a physical filesystem mapping. This automation does not approve Production go-live or verify Entra redirect registration, backend route mapping, API/session behavior, or DirectAdmin configuration. Confirm the physical mapping, approved IDs/redirect registration, and application/API availability with IT. Do not use the deployment script to modify API content or root `.htaccess`.
