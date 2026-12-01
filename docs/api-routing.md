# SAFE-OP API Routing

All frontend API requests use extensionless `/api/...` paths. The PHP backend
route table owns the mapping from those public paths to PHP scripts.

## Local development

Create React App serves the frontend on `http://localhost:3000`. The CRA proxy
in `package.json` forwards requests to `http://127.0.0.1:8000` without rewriting
the request path. For example, a browser request to
`http://localhost:3000/api/driver/search` reaches the backend as
`/api/driver/search`.

Leave `REACT_APP_SAFETY_API_URL` unset or empty in local development. The
development configuration always uses same-origin relative URLs, even if that
variable is present in a local environment file. Start the PHP API using the
backend team's approved local command and bind it to `127.0.0.1:8000`. The
frontend start wrapper binds CRA to loopback. Start it with:

```powershell
npm start
```

The proxy forwards `/api/...` requests and does not rewrite Microsoft OAuth
URLs. Browser-visible requests remain same-origin, so the existing profile
requests retain their credentialed cookie behavior.

## Production

Set `REACT_APP_SAFETY_API_URL` to the HTTPS API origin, for example
`https://api.example.com`. Configure only the origin; do not append `/api` or
an endpoint path. The frontend adds canonical `/api/...` paths itself. Build
time configuration rejects a missing host, non-HTTPS production URL, or a URL
with a path to prevent duplicate prefixes such as `/api/api/...`.

## Verified routes used by the frontend

| Method | Frontend path | Usage |
|---|---|---|
| GET | `/api/account/profile` | Restore local Microsoft profile session |
| POST | `/api/account/logout` | End local Microsoft profile session |
| POST | `/api/auth/challenge` | Obtain nonce challenge before Microsoft sign-in |
| POST | `/api/auth/microsoft-profile-exchange` | Exchange the current Microsoft ID token |
| GET | `/api/driver/search` | Driver Registry search |
| GET | `/api/driver/get` | Driver Detail |
| GET | `/api/driver/profile-image` | Driver Detail image |
| GET | `/api/driver/health-check-document` | On-demand health document viewer |

The backend route table also defines `/api/driver/export`; the current
frontend exports Registry data client-side and has no active request to that
route. Legacy ERP login/profile and account settings requests keep their
existing paths and behavior; their compatibility is outside the local
Microsoft profile route contract.
