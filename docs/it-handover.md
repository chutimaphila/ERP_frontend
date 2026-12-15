# NEWERP / SAFE-OP — คู่มือ Deployment และส่งมอบระบบให้ IT

เอกสารนี้เป็นจุดเริ่มต้นสำหรับทีม IT ในการรวมระบบ เตรียม deployment และรับช่วงดูแล SAFE-OP ระหว่าง frontend และ backend โดยอ้างอิง API/configuration contract จากเอกสารของแต่ละ repository เอกสารนี้ไม่อนุมัติ production go-live และไม่กำหนด hostname, web server, deployment directory หรือ secret ที่ยังไม่ได้รับการยืนยัน

## สถานะ Release และผลทดสอบ

| รายการ | สถานะ |
| --- | --- |
| Frontend source checkpoint ก่อนแก้เอกสาร | `main`, `b1f8b712022239547d6c14d522943af94bcafe4a`; working tree สะอาด |
| Backend source checkpoint ก่อนแก้เอกสาร | `main`, `f948a7bdb54d7a6cb535499dd9122f9a6cfeedd2`; working tree สะอาด |
| Frontend regression (2 Dec 2026) | 18 Jest suites / 145 tests passed, exit 0 |
| Frontend ESLint | 0 errors, 9 `no-console` warnings, exit 0 |
| Frontend build | Isolated temporary copy without `.env*` files and with placeholder-only values compiled successfully, exit 0; มี Browserslist database warning |
| Backend regression (2 Dec 2026) | 41/41 `*Test.php` scripts passed, exit 0 |
| PHP lint / Composer platform | 109/109 PHP files passed; platform requirements passed on PHP 8.4.27, exit 0 |
| Composer audit | ไม่พบ security vulnerability advisories, exit 0 |
| npm audit | 246 findings: 9 low, 129 moderate, 87 high, 21 critical; `--omit=dev`: 239 findings: 9 low, 129 moderate, 80 high, 21 critical; ทั้งสองคำสั่งคืน exit 1 ตาม findings |
| Browser / Production UAT | ไม่ได้รันใน Phase 6; UAT 25/25 เป็นหลักฐานที่ผู้ทดสอบรายงานก่อนหน้า ไม่ใช่ผลรอบนี้ |

Commit hashes เป็น source checkpoints ก่อนเริ่มแก้เอกสาร Phase 6; เอกสารที่แก้รอบนี้ยังไม่ commit ทั้งสอง working tree จึงมี documentation changes เพิ่ม ผล test/build เป็น local Windows verification บน Node.js 16.20.2, npm 8.19.4 และ PHP 8.4.27 เท่านั้น ไม่ยืนยัน PHP 8.1/Linux หรือ Production configuration

## ภาพรวมระบบและขอบเขต

- ERP เป็น application; SAFE-OP เป็น business module และ Driver Information เป็น protected feature แบบ read-only ครอบคลุม Registry, Detail, Excel export ฝั่ง Frontend, PDF รายบุคคล, CSV API ฝั่ง Backend, รูปพนักงาน และเอกสารตรวจสุขภาพตาม API ที่มีอยู่
- Accident Report ถูกนำออกจากขอบเขตระบบแล้ว
- Frontend เป็น React single-page application ที่เรียก API ผ่าน canonical `/api/...` paths; local development ใช้ `src/setupProxy.js` ส่ง API ไป backend loopback โดยรักษา Origin เดิม ส่วน production routing ต้องตั้งโดย IT
- Backend เป็น PHP API โดยแยก driver queries, ERP API client, Microsoft token validation, session/profile behavior, file proxy และ Driver Support service endpoint ออกจาก frontend
- ERP employee data เป็น read-only; account ที่ใช้ runtime ต้องได้รับ grant แบบ SELECT เท่านั้นสำหรับข้อมูล ERP ที่จำเป็น ห้ามเขียนหรือแก้ schema ข้อมูล ERP
- Driver Search เชื่อมข้อมูล `kpattgroup_admin.employee_mt` และ customer mapping ผ่าน `employee_mt.M_CUSTOMER` ไป `customer_data.CODE`; Vehicle relation ใช้ `kpattgroup_vehicles.vehicles_data` และ `DRIVER_CODE`; Account Profile local lookup อ่าน `kpattgroup_user.users` ด้วย normalized email และตรวจ `m365_oid` เมื่อมีค่า รายละเอียดและ field contract ให้ยึด backend source/API docs ไม่ใช้เอกสารนี้แทน schema migration หรือสิทธิ์ฐานข้อมูล
- Driver Support เป็น API แบบ server-to-server ใช้ `X-API-Key`; consuming backend ต้องผูกพนักงานกับ authenticated identity และ enforce authorization เอง ห้ามส่ง key ไป browser

### Standalone deployment กับ ERP integration

- Standalone deployment คือการ deploy Frontend SPA และ Backend API เป็น service ที่แยกจาก ERP แต่เชื่อม ERP API/ฐานข้อมูลแบบ read-only; Backend มี standalone ERP authentication/session contract ของตัวเอง
- การนำ SAFE-OP ไปฝังใน ERP เดิมต้องยืนยัน trusted ERP SSO/session contract, origin, route mounting และ cookie topology แยกต่างหาก; การมี standalone flow ไม่ได้ยืนยันว่า ERP เดิมเชื่อมแล้ว
- ห้ามใช้ Local Microsoft profile cookie หรือ development bypass เป็น Production identity; Frontend permissions ใช้ควบคุม menu/route เพื่อ UX เท่านั้น Backend เป็น authorization authority

### Technology และ runtime

| ส่วน | Version / compatibility |
| --- | --- |
| Frontend | React 16.13.1, React DOM 16.13.1, installed/locked `react-scripts` 3.4.4 (manifest range begins at 3.4.1), Material UI v4 (`@material-ui/core` 4.9.9), React Router v5 |
| Microsoft SPA | `@azure/msal-browser` 2.39.0, `@azure/msal-react` 1.5.13 |
| Frontend build runtime | Node.js 16.20.2 และ npm 8.19.4 (ยืนยัน executable และ version ใน Phase 6) |
| Composer | Composer 2.11.2 บน local verification runner; ใช้ project lockfile |
| Backend runtime | PHP `^8.1`; ตรวจจริงบน Windows PHP 8.4.27; PHP 8.1 และ Linux ยังไม่ได้ทดสอบ |
| Backend libraries | `firebase/php-jwt` 7.2.2, `vlucas/phpdotenv` 5.8.0 ตาม `composer.lock` |
| PHP extensions | ตรวจ source/docs แล้วต้องมี `pdo_mysql`, `mbstring`, `curl`, `openssl`, `session`, `json`; Composer platform check เพิ่มเติมตรวจ `iconv`, `pcre` และ PHP version บนเครื่องปัจจุบัน |

Version ฝั่ง JavaScript อ้างอิง package manifest/lockfile ที่ตรวจใน repository; dependency range ใน `package.json` ไม่ได้ยืนยัน package ที่ติดตั้งใน production runtime

## เอกสารอ้างอิงตาม repository

เปิดเอกสาร Frontend ผ่าน relative links ใน repository นี้ ส่วนเอกสาร Backend ใช้ path relative จาก backend repository root ซึ่งไม่ขึ้นกับตำแหน่ง clone หาก backend repository มีการเผยแพร่ remote URL ในอนาคต จึงค่อยเพิ่ม web links ได้ ไม่ระบุ remote URL ที่ยังไม่ได้ยืนยัน (ไม่คัดลอก API tables ซ้ำ เพื่อป้องกัน contract drift):

| หัวข้อ | Frontend repository | Backend repository |
| --- | --- | --- |
| API routing | [Frontend routing](api-routing.md) | Backend repository: `docs/api-routing.md` |
| Local Microsoft Account Profile | [Frontend profile flow](account-profile-api.md) | Backend repository: `docs/account-profile-api.md` |
| Environment/configuration | [Frontend key names](../.env.example) (names only) | Backend repository: `docs/backend-configuration.md`, `.env.example` |
| Driver File API | Consumer: [`src/services/driverService.js`](../src/services/driverService.js) | Backend repository: `docs/driver-file-api.md` |
| Driver Support server-to-server API | N/A; frontend must not call with service key | Backend repository: `docs/driver-support-api.md` |
| Driver API implementation | [`src/services/driverService.js`](../src/services/driverService.js) | Backend repository: `driver/search.php`, `driver/get.php`, `driver/export.php`, `objects/Driver.php`, `objects/DriverRelatedData.php` |
| Postman collection | N/A | Backend repository: `docs/postman/DriverSupport.postman_collection.json`; environment template `docs/postman/DriverSupport.local.postman_environment.json` |

Backend docs ที่มี deployment detail อยู่แล้วควรเป็นแหล่งอ้างอิงหลักสำหรับ status, request/response, validation และ security contract การแก้ contract ต้องทำใน backend repository และประสาน consumer ก่อน release

## API และ authentication boundary

### Canonical routes

เส้นทาง API หลักใช้ `/api/` และไม่มี `.php`; route table ที่ครบและ legacy aliases อยู่ใน backend `docs/api-routing.md` ตัวอย่าง routes ที่ frontend ใช้:

| Method | Canonical path | การใช้งาน / boundary |
| --- | --- | --- |
| `GET` | `/api/driver/search` | Search; Backend revalidates standalone identity, eligibility and role permission |
| `GET` | `/api/driver/get` | Detail; protected ด้วย middleware เดียวกัน |
| `GET` | `/api/driver/export` | Backend CSV route; Frontend export ที่ใช้ใน Registry เป็น client-side Excel |
| `GET` | `/api/driver/profile-image` | Binary image; production integration ปิดโดย default และต้องอนุมัติ upstream access |
| `GET` | `/api/driver/health-check-document` | PDF; production integration ปิดโดย default และต้องอนุมัติ upstream access |
| `POST` | `/api/auth/challenge` | One-time nonce challenge ของ standalone flow; endpoint unavailable เมื่อ auth ปิด |
| `POST` | `/api/auth/microsoft-login` | Production standalone ID token exchange เมื่อ IT เปิดใช้งาน |
| `POST` | `/api/auth/microsoft-profile-exchange` | Local M365 profile-only exchange เท่านั้น |
| `GET` | `/api/account/profile` | Restore Local profile หรือ Production standalone profile ตาม mode |
| `POST` | `/api/account/logout` | Logout Local profile หรือ Production standalone session ตาม mode |
| `GET` | `/api/driver-support/driver`, `/vehicle`, `/vehicles` | Service-to-service endpoints; API key ฝั่ง server เท่านั้น |

Development PHP router รองรับ canonical routes และ legacy `.php` paths; production web server ยังไม่ได้เลือก ต้อง map path แบบ exact และไม่ redirect POST requests รายละเอียด method, input fields, response fields และ HTTP errors อยู่ใน API docs รายไฟล์ ไม่ควรอนุมานจากตารางย่อนี้

### ขอบเขตการยืนยันตัวตนและสิทธิ์

- Local Microsoft Account Profile flow (`challenge` → MSAL nonce → one-time ID token exchange → profile session cookie) ใช้สำหรับ local development เท่านั้น ไม่สร้าง ERP session และไม่ให้สิทธิ์ Driver API โดยทั่วไป ยกเว้น File API สองรายการภายใต้ local allowlist แยกต่างหาก
- Production standalone flow ตรวจ Microsoft ID token, tenant, audience, challenge nonce และ replay; ค้น mapping ด้วย verified tenant/object ID แล้วออก Backend-managed HttpOnly cookie session ไม่มี ERP token ใน browser storage
- `STANDALONE_ERP_AUTH_ENABLED=false` และ `ERP_ACCOUNT_ELIGIBILITY_POLICY=deny_all` เป็นค่าเริ่มต้น Production `mapped_user` ให้ผู้ใช้ที่ map กับ ERP row ได้หนึ่งรายการผ่าน eligibility โดยไม่กรอง role แต่ schema ไม่มี status/active field; IT ต้องยอมรับข้อจำกัดนี้ก่อนตั้งค่า `mapped_user`
- ทุก mapped user ที่ผ่าน eligibility ใช้ระบบได้; roles แบบ exact/case-sensitive `Account`, `Operation`, `Marketing`, `Maintenance`, `Admin`, `AdminHR`, `Managing Director`, `Safety` และ `AdminIT` ได้ `driver.read`; role อื่นถูกปฏิเสธจาก Driver Information APIs
- Profile/Driver requests revalidate mapping/role และ session expiration; cookie, Origin, CORS และ CSRF ใช้ contract ใน Backend docs การ logout ของ application ไม่เท่ากับ Microsoft sign-out
- Frontend route/UI checks และ `role`/`posit` ที่แสดงผลไม่ใช่ security boundary
- ห้ามเปิด `ACCOUNT_PROFILE_LOCAL_M365_ENABLED` หรือ `DRIVER_FILE_INTEGRATION_ENABLED` ใน production; ห้ามนำ local test account, email, token, nonce หรือ local browser state ไปเป็น production identity
- Driver File feature gate ปิดโดย default; แม้จะผ่าน user authorization แล้ว IT ยังต้องยืนยันว่า upstream employee-file endpoints มีการป้องกันที่เหมาะสม เพราะหลักฐาน upstream authentication/authorization ยังไม่พร้อม
- Driver Support API key เป็น service credential ต้องเก็บใน backend secret store, rotate/revoke ได้ และห้ามอยู่ใน frontend bundle, Postman export หรือ log

## ขั้นตอนเตรียม Deployment

### ก่อนเริ่ม

IT ต้องกำหนดและอนุมัติ production domain/origin, hosting/web-server technology, deployment directories, PHP SAPI/runtime, TLS termination, proxy topology, ERP API host, database endpoints/grants และ secret delivery mechanism ก่อน ระบบนี้ยังไม่มี production hostname หรือ deployment path ที่ยืนยันแล้ว ห้ามใช้ค่า placeholder ในเอกสารเป็นค่าจริง

### Build และติดตั้ง dependencies

ใช้ lockfiles และ runtime version ที่อนุมัติ ห้าม `npm audit fix` หรือแก้ dependency เพื่อทำ deployment โดยไม่มี security/change approval:

```powershell
# Run from the frontend repository root
npm ci
npm run build
```

```sh
# Run from the backend repository root
composer install --no-dev --prefer-dist --optimize-autoloader
```

คำสั่งเป็นขั้นตอนมาตรฐานที่เสนอสำหรับ clean deployment; release evidence ยืนยัน frontend production build ด้วย synthetic configuration แต่ไม่ได้ยืนยัน build ด้วยค่า production จริงหรือ backend deployment บน target host

Frontend เป็น static build จาก `build/`; จัดวางตาม deployment path ที่ IT เลือก และกำหนด SPA fallback ไปยัง entry point ตาม server policy โดยเว้น API path ให้ backend routing รับผิดชอบ ค่า `REACT_APP_*` ถูกฝังใน build จึงต้องตั้งค่าก่อน build; ตรวจ `.env.example` สำหรับ key names เท่านั้น ห้ามเปิดหรือแนบ `.env` จริงกับเอกสาร/PR

### ไฟล์ที่ไม่ควรเผยแพร่

- Frontend web root ให้ publish เฉพาะ static build artifact ที่ผ่าน review; ไม่ deploy `.git/`, `node_modules/`, test fixtures/reports, local `.env*`, source maps ที่ไม่ได้อนุมัติ, scripts ที่ใช้เฉพาะ development หรือ local Postman secrets/environments
- Backend public HTTP surface ต้องจำกัดด้วย exact route allowlist; ห้าม expose `.env*`, `.git/`, `config/`, `objects/`, `middleware/`, `tests/`, `docs/`, Composer metadata, runtime storage, logs, cache หรือ directory listing
- Backend runtime ต้องมี PHP implementation และ Composer `vendor/` ที่จำเป็นต่อการ execute; การกัน direct download/HTTP access ของ `vendor/` และ repository internals เป็นหน้าที่ web-server rules ไม่ใช่การลบ dependencies ที่ runtime ต้องใช้
- ห้ามใส่ database passwords, Driver Support API keys, Microsoft client secrets, tokens, cookies หรือ document references ลง build artifacts, logs, source control หรือ handover package

### Backend configuration และ PHP runtime

ใช้ Frontend `.env.production.example` และ Backend `.env.production.example` เป็นรายการชื่อตัวแปรเท่านั้น; provision ค่าจริงจาก IT secret/config management โดยไม่เปิดหรือคัดลอก `.env` จริง กลุ่ม Frontend ได้แก่ `REACT_APP_SAFETY_API_URL`, `REACT_APP_MSAL_CLIENT_ID`, `REACT_APP_MSAL_TENANT_ID`, `REACT_APP_MSAL_REDIRECT_URI`, `REACT_APP_AUTH_CSRF_HEADER`, `REACT_APP_DEV_MSAL_AUTH`, `REACT_APP_DEV_AUTH_BYPASS`, `REACT_APP_GA_MEASUREMENT_ID` กลุ่ม Backend ได้แก่ `APP_ENV`, `DB_*`, `ERP_API_BASE_URL`, `ERP_API_TIMEOUT`, `FRONTEND_URL`, `SESSION_*`, `AUTH_*`, `MICROSOFT_*`, `STANDALONE_ERP_AUTH_ENABLED`, `ERP_ACCOUNT_ELIGIBILITY_POLICY`, `ACCOUNT_PROFILE_LOCAL_M365_ENABLED`, `DRIVER_FILE_INTEGRATION_ENABLED` และ `DRIVER_SUPPORT_*` ยึดค่าที่อนุมัติและคำอธิบายในตัวอย่าง/Backend configuration docs; อย่าคัดลอก Local values ไป Production

ก่อนเปิด traffic ให้ตรวจ:

- PHP runtime รองรับ `^8.1` และเปิด extensions ที่โค้ดใช้: `pdo_mysql`, `mbstring`, `curl`, `openssl`, `session`, `json`; ตรวจ Composer platform requirements บน PHP SAPI เดียวกับ web request
- `APP_ENV` เป็น `production`; local-only account profile และ file integrations คงปิด; Driver Support คงปิดจนมีอนุมัติ production ครบ
- Production Frontend ใช้ app registration `TEAMKPNSYSTEM`; Local ใช้ Development App Registration แยกกัน ตั้ง client/tenant IDs ให้ตรง environment และลงทะเบียน redirect URI ที่ตรงกับ `REACT_APP_MSAL_REDIRECT_URI` บน app registration ที่ถูกต้อง ห้ามใส่ client secret ใน SPA
- คง `STANDALONE_ERP_AUTH_ENABLED=false` และ `ERP_ACCOUNT_ELIGIBILITY_POLICY=deny_all` จนกว่าจะอนุมัติเปิด Production แยกเป็น change record; `mapped_user` ต้องได้รับการอนุมัติจาก IT เนื่องจากไม่มีสถานะ active ใน user schema
- `DB_USERNAME` เป็น least-privilege/read-only account สำหรับ query ERP ที่อนุมัติ; ห้ามให้ write/schema privileges
- `ERP_API_BASE_URL` เป็น HTTPS origin ตามที่ IT จัดให้; `FRONTEND_URL` เป็น HTTPS origin ที่ตรงตัว ไม่มี path/query/trailing path และ CORS อนุญาตเฉพาะ origin ที่อนุมัติ
- TLS ใช้ทั้ง browser-to-server และ backend upstream requests; หากมี reverse proxy ให้กำหนด trusted proxy headers, HTTPS enforcement, request size/timeouts, rate limits และการกรอง duplicate security headers
- PHP `session.save_path` เขียนได้เฉพาะ runtime identity และอยู่นอก public document root; กำหนด `MICROSOFT_JWKS_CACHE_DIR` เป็น absolute path นอก document root ด้วย restricted permissions
- สำหรับหลาย PHP workers/nodes ให้ IT ยืนยันว่า session store ใช้ร่วมกันหรือมี routing แบบ sticky ที่เหมาะสม; ห้ามสมมติว่า local filesystem session files แชร์ข้าม host ได้
- Log และ monitoring ต้อง redact cookies, authorization headers, API keys, ID token, employee data และ upstream document references

### Web-server routing และ public document root

Production server ยังไม่ได้เลือกและไม่มี deployment path ที่ยืนยันไว้ ให้ IT ทำ route table จาก backend `docs/api-routing.md` โดย:

- map เฉพาะ canonical `/api/...` paths ไปยัง PHP implementation ที่กำหนด คง method, query, body และ required headers เดิม ห้าม redirect POST
- กัน HTTP access ไปยัง repository internals เช่น `config/`, `objects/`, `middleware/`, `tests/`, `docs/`, Composer metadata, `.env*`, `vendor/`, logs, sessions และ cache
- expose เฉพาะ API entry points ที่ได้รับอนุมัติผ่าน route mapping; อย่าตั้ง repository root เป็น public document root และอย่าใช้ development `router.php` แทน production access controls
- ปิด static listing, source/config download, backup/archive access และ PHP execution ใน writable directories

### Writable directories

มีเพียง runtime directories ที่จำเป็นต้อง writable โดย web/PHP process: PHP session storage และ absolute JWKS cache directory ที่อยู่นอก document root ควรสร้างโดย deployment automation/IT และจำกัด permission ตาม service identity ไม่มีการยืนยัน path ของ production log/cache/upload ที่เฉพาะเจาะจงใน release นี้; ห้ามเดา path หรือเปิด writable permission แบบกว้าง

ตัวอย่างตรวจสอบบน Linux หลัง IT กำหนด path (แทน placeholder ผ่าน deployment configuration; ห้ามนำ secret/path ส่วนตัวลง Git):

```sh
php -v
php --ini
php -m
php -i | grep -E 'session.save_path|session.use_strict_mode|session.use_only_cookies'
composer check-platform-reqs
stat -c '%U:%G %a %n' "$SESSION_DIR" "$JWKS_CACHE_DIR"
test -w "$SESSION_DIR" && test -w "$JWKS_CACHE_DIR"
```

PHP 8.1/Linux compatibility ยังไม่ได้รันใน environment นี้; IT ต้องรัน checks บน PHP SAPI ที่ให้บริการ HTTP จริง รวมถึง `composer install --no-dev --prefer-dist --optimize-autoloader`, PHP lint และ Backend test scripts ก่อนเปิด traffic ตัวอย่างคำสั่งตรวจหลังติดตั้ง dependencies:

```sh
composer check-platform-reqs
composer audit --locked
find . -path ./vendor -prune -o -type f -name '*.php' -print0 | xargs -0 -n1 php -l
for file in tests/*Test.php; do php "$file" || exit 1; done
php -r '$p=ini_get("session.save_path"); echo (is_string($p) && is_writable($p)) ? "session path writable\n" : "session path unavailable\n";'
php -r '$p=$_ENV["MICROSOFT_JWKS_CACHE_DIR"] ?? ""; echo (is_string($p) && $p !== "" && is_writable($p)) ? "JWKS cache writable\n" : "JWKS cache unavailable\n";'
```

Frontend CI/deployment checks ใช้ lockfile และ runtime ที่อนุมัติ; production build variables เป็น public browser configuration และห้ามมี secrets:

```sh
node --version
npm --version
npm ci
npm run lint
npm test -- --watchAll=false --runInBand
npm run build
npm audit
npm audit --omit=dev
```

### Smoke test และ rollback

Smoke test หลัง deploy ใน environment ที่ได้รับอนุมัติ:

1. ตรวจ HTTPS certificate, redirect policy, frontend SPA route และ static asset loading
2. เรียก canonical API แบบ unauthenticated ตาม policy แล้วตรวจ expected status/error envelope; ยืนยัน unknown route เป็น 404 และ internal files เข้าจาก HTTP ไม่ได้
3. ตรวจ Driver Search/Detail ด้วยผู้ใช้ที่ผ่าน ERP auth และได้รับสิทธิ์ โดยตรวจ leading zeros, filter, pagination และ CSV behavior โดยไม่เก็บข้อมูลบุคคลใน test artifact
4. ตรวจ image/PDF เฉพาะหลัง IT อนุมัติ trusted file integration; ยืนยัน no-store, MIME, size limit, access denial และไม่มี reference/token ใน browser response/log
5. ก่อนอนุมัติเปิด authentication ให้ยืนยัน endpoints ตอบ unavailable เมื่อ flag ปิด; หลังได้รับอนุมัติจึงทดสอบ TEAMKPNSYSTEM login/logout/session expiry และ role denial ด้วย test identities ที่ IT จัดเตรียม Local M365 profile exchange ต้อง unavailable ใน production
6. หากใช้ Driver Support ให้ทดสอบจาก consuming backend ด้วย secret จาก secret store; ยืนยัน frontend ไม่เห็น API key และ consumer enforce driver-level authorization
7. บันทึกผล, timestamp, deployment commit, config version identifier (ห้าม secret) และผู้อนุมัติ

Rollback: IT ต้องเก็บ known-good frontend build/backend release artifact และ config version ก่อน deployment; rollback frontend และ backend ตาม release procedure ของ hosting ที่เลือก, ตรวจ compatibility ของ canonical routes, clear/revoke compromised credentials/session ตาม incident policy, แล้วทำ smoke test ซ้ำ ไม่มี database migration หรือ schema change ที่ระบุใน release นี้ แต่ควรตรวจ change record จริงก่อน rollback

## ความปลอดภัยและข้อจำกัดที่ทราบ

- Production authentication/authorization implementation มีอยู่แต่ปิดด้วย `STANDALONE_ERP_AUTH_ENABLED=false`; ไม่มี Production sign-in/runtime verification ใน Phase 6
- Eligibility `mapped_user` ใช้ unique verified `m365_oid` mapping แต่ไม่ตรวจ account active status; ต้องมี IT approval หรือมี authoritative eligibility contract แยกต่างหากก่อนเปิด
- Driver permission ใช้ exact roles `Account`, `Operation`, `Marketing`, `Maintenance`, `Admin`, `AdminHR`, `Managing Director`, `Safety` และ `AdminIT`; Role changes/mapping are re-read per protected request; Frontend display values are not trusted for access control
- Employee image/health document Production feature ปิดโดย default; upstream ERP file authentication/authorization ยังไม่มีหลักฐานยืนยัน แม้ backend จะตรวจ user/session/role, MIME, size และ references ก่อน proxy ก็ตาม ห้ามเปิดจน upstream owner ยืนยัน policy และ connectivity
- Driver Support ต้องมี production key ที่สุ่มอย่างปลอดภัย, secret storage, rotation/revocation, network restrictions, rate limit, duplicate-header enforcement และ authorization ใน consuming backend
- npm audit รอบนี้พบ 246 findings (9 low, 129 moderate, 87 high, 21 critical); `--omit=dev` พบ 239 (9 low, 129 moderate, 80 high, 21 critical) `--omit=dev` ยังรวม CRA/build-time package ที่ประกาศใน `dependencies`; จำนวนนี้จึงไม่ใช่จำนวน vulnerability ใน shipped JavaScript bundle ให้ IT/security ทำ package-path, reachability และ remediation/risk acceptance review ก่อน go-live
- Legacy stack (React 16, CRA 3, Material UI 4 และ PHP target floor 8.1) มีข้อจำกัด compatibility/support; การอัปเกรดต้องเป็นงาน change แยกพร้อม regression/security review ไม่อยู่ใน release นี้
- Backend ใช้ PHP `^8.1`; รอบนี้ตรวจจริงเฉพาะ Windows PHP 8.4.27, Composer platform check ผ่านและ `composer audit` ไม่พบ advisory ณ 2 ธันวาคม 2026; PHP 8.1/Linux SAPI ยังไม่ผ่าน verification
- ESLint ผ่าน 0 errors / 9 `no-console` warnings จาก sanitized development diagnostics; Jest มี Material UI mock DOM prop warnings ที่บันทึกเป็น TD-DET-016 และ Browserslist เตือน `caniuse-lite` เก่าใน build ทั้งสองรายการยังไม่ใช่การยืนยันว่า Browser Console ปลอด warning ใหม่
- Local File API ใช้ Local profile session + loopback + tenant/object allowlist; Production feature gate ปิดโดย default การเปิด flag เพียงค่าเดียวไม่เพียงพอ และยังไม่มีหลักฐานยืนยัน upstream ERP file authentication/authorization
- API contract และ API docs ไม่แทนการตรวจ schema/permissions ใน production database; การตรวจครั้งนี้ไม่เชื่อมฐานข้อมูล production

### สถานะ Dependency Security

| กลุ่ม | ผลที่ยืนยันได้ | สิ่งที่ยังไม่ยืนยัน |
|---|---|---|
| Frontend application dependencies | `npm audit --omit=dev` รายงาน 239 findings ใน dependency graph ที่ไม่ใช่ `devDependencies` | ไม่ได้ยืนยันว่าแต่ละ dependency ถูกนำเข้า shipped bundle หรือ path นั้นเรียกใช้ได้จาก feature จริง |
| Frontend development dependencies | Full `npm audit` รายงาน 246 findings; เพิ่มจาก `--omit=dev` อีก 7 findings ใน aggregate | ต้องตรวจราย package/advisory และแยก dependency path ก่อนตัดสิน remediation |
| Build-time dependencies | `react-scripts` 3.4.4 ถูกประกาศใต้ `dependencies`; จึงยังรวมอยู่ใน `--omit=dev` tree แม้จะใช้ใน build | จำนวนจาก `--omit=dev` ไม่ใช่จำนวน runtime code ที่อยู่ใน JS bundle |
| Backend Composer dependencies | `composer audit --locked` ไม่พบ advisory ใน run นี้ | ไม่ยืนยัน PHP 8.1/Linux runtime compatibility หรือความเสี่ยงของระบบอื่นที่ไม่อยู่ใน lockfile |

NPM audit ยืนยัน advisory findings ใน dependency graph ตาม registry ณ วันที่ 2 ธันวาคม 2026 ตัวอย่าง direct findings ที่รายงาน ได้แก่ `axios`, `chart.js`, `draft-js`, `js-cookie`, `jsonwebtoken`, `lodash`, `moment`, `prismjs`, `react-markdown` และ `react-scripts` ระดับ High; `react-quill` และ `uuid` ระดับ Moderate ส่วน `eslint`, `eslint-plugin-mdx` และ `mdx-loader` เป็น Dev dependency findings ระดับ High รายงานระบุว่า fix หลายรายการต้องใช้ major upgrade และ `react-draft-wysiwyg` ไม่มี automatic fix

นี่เป็น verified advisory match กับ package graph ไม่ใช่ข้อยืนยัน exploitability/reachability ใน shipped bundle และยังไม่ได้ review advisory ทีละรายการหรือเส้นทางเรียกใช้ ห้ามปิด finding ด้วยการอัปเกรดอัตโนมัติ ให้ security owner จัดทำ remediation plan ที่เข้ากันกับ React 16/CRA 3 หรือ formal risk acceptance พร้อม owner และ deadline ก่อน go-live

### Troubleshooting

| อาการ | จุดตรวจสอบ |
|---|---|
| Frontend แจ้ง API URL configuration invalid | ตรวจ `REACT_APP_SAFETY_API_URL` ให้เป็น HTTPS origin ไม่มี path/query/credentials และ rebuild หลังแก้ค่า |
| Microsoft login ตอบ `404` | ตรวจ `STANDALONE_ERP_AUTH_ENABLED`; ค่าเริ่มต้นปิดและต้องไม่เปลี่ยนโดยไม่มี IT approval |
| Microsoft login ตอบ `401` | ตรวจ TEAMKPNSYSTEM tenant/audience, ID token, one-time challenge nonce และ exact unique `m365_oid` mapping; ห้ามใช้ token เก่าหรือแก้ role ที่ Frontend |
| API ตอบ `403` | ตรวจ exact `FRONTEND_URL`/Origin, CSRF header สำหรับ logout, หรือ permission `driver.read` จาก Backend profile; ห้ามแก้ด้วย Frontend-only role override |
| Profile/Driver session กลับเป็น unauthenticated | ตรวจ PHP session cookie attributes, secure HTTPS topology, shared session storage/load balancing, session expiration และ identity mapping refresh |
| รูปหรือ PDF ตอบ `503` | ตรวจ `DRIVER_FILE_INTEGRATION_ENABLED`, standalone auth/policy configuration และการอนุมัติ upstream file access; อย่าเปิด feature โดยไม่ตรวจ upstream authorization |
| API route ตอบ `404` ใน Production | ตรวจ exact canonical route mapping และยืนยันว่า web server ไม่ redirect method/URI; ห้ามใช้ development `router.php` เป็น access control |
| Audit exit code เป็น `1` | npm audit คืน non-zero เมื่อพบ advisory findings; บันทึก report/owner และ disposition อย่ารัน `npm audit fix` โดยอัตโนมัติ |

## IT handover checklist

### IT-owned responsibilities ก่อน deployment

- [ ] ยืนยัน hosting topology, production domain/origins, deployment paths, PHP SAPI/version และ supported operating system
- [ ] ยืนยัน topology ว่าจะ deploy standalone หรือ integrate เข้า ERP เดิม; ถ้า integrate ต้องยืนยัน ERP SSO/session contract แยกจาก standalone Backend flow
- [ ] ยืนยัน `TEAMKPNSYSTEM` app registration, public client/tenant IDs, exact HTTPS redirect URI, logout URI และ ownership ของ Entra configuration
- [ ] อนุมัติ account eligibility: ตรวจ unique `users.m365_oid` mapping, ยอมรับข้อจำกัดไม่มี active-status หรือกำหนด authoritative rule ก่อนเปลี่ยนจาก `deny_all` เป็น `mapped_user`; เปิด `STANDALONE_ERP_AUTH_ENABLED` เฉพาะ change ที่ได้รับอนุมัติ
- [ ] ตรวจ server-side authorization สำหรับ Search, Detail, Export และ file endpoints; ยืนยัน roles `Account`, `Operation`, `Marketing`, `Maintenance`, `Admin`, `AdminHR`, `Managing Director`, `Safety` และ `AdminIT` ได้ `driver.read`
- [ ] อนุมัติ employee image/health-document upstream authentication/authorization, data handling, limits, retention และ audit ก่อนเปิด file integration
- [ ] จัด provision SELECT-only database grants และยืนยัน database/table mapping กับ DBA โดยไม่เปิดเผย credentials
- [ ] จัด production ERP API URL และ timeout policy; ยืนยัน backend-to-ERP authentication/response contract
- [ ] กำหนด production frontend CORS origin, HTTPS/TLS, cookie/session flags, CSRF behavior และ trusted proxy behavior
- [ ] กำหนด document root/routing allowlist, internal-file denial, writable paths, ownership/permissions, backups, monitoring และ log redaction
- [ ] อนุมัติ/จัดการ Driver Support production key ผ่าน secret manager พร้อม rotation/revocation, network restrictions และ consumer authorization
- [ ] ให้ security team triage npm advisories ทั้งหมด รวมถึง critical; เลือก remediation หรือบันทึก formal risk acceptance ก่อน go-live
- [ ] ยืนยัน PHP `^8.1`, Linux SAPI compatibility และ extension availability บน target host; รัน Composer platform checks, all backend tests, PHP lint และ smoke tests
- [ ] เลือก production build-time frontend config จาก approved values โดยไม่ใช้ local M365 profile flow หรือ development bypass

### เกณฑ์รับมอบระบบ

- [ ] API/route/auth/data contracts ได้รับ review โดย frontend, backend, DBA และ IT owners
- [ ] IT มี deployment/runbook, rollback owner, incident/contact route, secret rotation process และ operational monitoring
- [ ] Automated test/build/lint evidence อ้างอิง commit hashes ที่ระบุและ artifact checksums
- [ ] Security findings มี owner, severity, disposition และ deadline หรือ formal risk acceptance
- [ ] UAT ครอบคลุม authorized user, unauthorized user, no file, file error, session expiry และ supported browsers

### เกณฑ์อนุมัติเปิดใช้งานจริง

Go-live ต้องมีการอนุมัติแยกจาก handover: `mapped_user`/eligibility rule ได้รับการอนุมัติ, Production authentication flag เปิดด้วย change approval, TEAMKPNSYSTEM redirect/config ถูกยืนยัน, server-side authorization ผ่าน, file integration อนุมัติหรือปิด, deployment config/HTTPS/CORS/CSRF/session/document-root ผ่าน review, npm findings มี remediation หรือ formal risk acceptance, PHP 8.1/Linux checks และ Production UAT ผ่าน และ business/IT owners ลงนาม acceptance

## ข้อมูล deployment ที่ยังขาด

- Production hostname, frontend/backend origins และ DNS/TLS owners
- Web-server technology/version, PHP SAPI, operating system, deployment directories และ process/service identity
- Production ERP API origin/authentication contract, DB host/port/database grants และ secret manager
- Role values/mapping และ trusted session/identity integration
- Production file-service approval, upstream lifecycle และ retention/log policy
- Driver Support consumers, network topology, production key owner/rotation window
- Browser support matrix, availability/SLO, monitoring/alerting, backup and incident contacts
- Final security audit disposition และ signed UAT/go-live approval
