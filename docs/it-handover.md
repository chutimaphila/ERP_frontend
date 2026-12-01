# SAFE-OP — คู่มือ Deployment และส่งมอบระบบให้ IT

เอกสารนี้เป็นจุดเริ่มต้นสำหรับทีม IT ในการรวมระบบ เตรียม deployment และรับช่วงดูแล SAFE-OP ระหว่าง frontend และ backend โดยอ้างอิง API/configuration contract จากเอกสารของแต่ละ repository เอกสารนี้ไม่อนุมัติ production go-live และไม่กำหนด hostname, web server, deployment directory หรือ secret ที่ยังไม่ได้รับการยืนยัน

## สถานะ Release และผลทดสอบ

| รายการ | สถานะ |
| --- | --- |
| Frontend repository | branch `main`, commit `f5a9be0c489fbd7ee1dcddba1d73813ba08a0f2a` |
| Backend repository | branch `main`, commit `9235808859377d4b7d88a2226979b8bbafeda658` |
| Working tree ขณะตรวจ | ทั้งสอง repository สะอาด |
| Frontend regression | release evidence ที่ได้รับ: 123/123 tests passed |
| Backend regression | release evidence ที่ได้รับ: 32/32 test files passed; PHP lint 92/92 files passed |
| Frontend production build | release evidence ที่ได้รับ: build ผ่านด้วย synthetic configuration; ไม่ใช่ production configuration |
| Composer audit | release evidence ที่ได้รับ: ไม่พบ security vulnerability advisories |
| npm audit | release evidence ที่ได้รับ: 246 vulnerabilities; `--omit=dev`: 239 (9 low, 129 moderate, 80 high, 21 critical) |
| Local browser UAT | 25/25 รายการตาม Checklist ที่ผู้พัฒนายืนยัน รวม Export Excel, Microsoft login, รูปพนักงาน และ PDF ตรวจสุขภาพ |

Commit hashes เป็น Source Code checkpoint จากรายงาน Git ก่อนแก้เอกสาร ไม่ใช่ commit เอกสารล่าสุด ส่วนตัวเลข tests, audits, build และ browser UAT เป็นผล release ที่ผู้ร้องขอส่งมา ไม่ได้รันซ้ำในงานเอกสารนี้ ควรแนบ CI/test report และ audit report ต้นฉบับเข้ากับ release record ก่อนอนุมัติ go-live

## ภาพรวมระบบและขอบเขต

- SAFE-OP เป็นโมดูล Driver Information แบบ read-only สำหรับเชื่อมเข้ากับ ERP เดิม ครอบคลุม Driver Registry, Driver Detail, Excel export ฝั่ง Frontend, PDF รายบุคคล, CSV API ฝั่ง Backend, รูปพนักงาน และเอกสารตรวจสุขภาพ ตาม API ที่มีอยู่
- Accident Report ถูกนำออกจากขอบเขตระบบแล้ว
- Frontend เป็น React single-page application ที่เรียก API ผ่าน canonical `/api/...` paths; local development ใช้ `src/setupProxy.js` ส่ง API ไป backend loopback โดยรักษา Origin เดิม ส่วน production routing ต้องตั้งโดย IT
- Backend เป็น PHP API โดยแยก driver queries, ERP API client, Microsoft token validation, session/profile behavior, file proxy และ Driver Support service endpoint ออกจาก frontend
- ERP employee data เป็น read-only; account ที่ใช้ runtime ต้องได้รับ grant แบบ SELECT เท่านั้นสำหรับข้อมูล ERP ที่จำเป็น ห้ามเขียนหรือแก้ schema ข้อมูล ERP
- Driver Search เชื่อมข้อมูล `kpattgroup_admin.employee_mt` และ customer mapping ผ่าน `employee_mt.M_CUSTOMER` ไป `customer_data.CODE`; Vehicle relation ใช้ `kpattgroup_vehicles.vehicles_data` และ `DRIVER_CODE`; Account Profile local lookup อ่าน `kpattgroup_user.users` ด้วย normalized email และตรวจ `m365_oid` เมื่อมีค่า รายละเอียดและ field contract ให้ยึด backend source/API docs ไม่ใช้เอกสารนี้แทน schema migration หรือสิทธิ์ฐานข้อมูล
- Driver Support เป็น API แบบ server-to-server ใช้ `X-API-Key`; consuming backend ต้องผูกพนักงานกับ authenticated identity และ enforce authorization เอง ห้ามส่ง key ไป browser

### Technology และ runtime

| ส่วน | Version / compatibility |
| --- | --- |
| Frontend | React 16.13.1, React DOM 16.13.1, installed/locked `react-scripts` 3.4.4 (manifest range begins at 3.4.1), Material UI v4 (`@material-ui/core` 4.9.9), React Router v5 |
| Microsoft SPA | `@azure/msal-browser` 2.39.0, `@azure/msal-react` 1.5.13 |
| Frontend build runtime | Node.js 16.20.2, npm 8.19.4 ตาม release baseline ที่ส่งมา; ตรวจค่า exact ใน release runner ก่อน build |
| Backend | PHP `^8.1`; backend AGENTS ระบุ local CLI 8.4.27; PHP 8.1 runtime และ Linux production runtime ยังไม่ผ่านการยืนยันใน release evidence |
| Backend libraries | `firebase/php-jwt` 7.2.2, `vlucas/phpdotenv` 5.x (ตรวจ exact version จาก Backend `composer.lock` ก่อน deploy) |
| PHP extensions ที่ source ใช้ | PDO MySQL (`pdo_mysql`), `mbstring`, `curl`, `openssl`, `session`, `json`; ตรวจเปิดใช้จริงบน target PHP SAPI ก่อน deploy |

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
| `GET` | `/api/driver/search` | Registry search; backend ต้อง enforce user authorization ก่อนเปิด production |
| `GET` | `/api/driver/get` | Driver Detail; รับ identifier ตาม API contract |
| `GET` | `/api/driver/export` | Backend CSV route; frontend release ใช้ export client-side ตาม implementation ปัจจุบัน |
| `GET` | `/api/driver/profile-image` | รูปพนักงานแบบ on-demand; file feature production ปิดอยู่ |
| `GET` | `/api/driver/health-check-document` | PDF ตรวจสุขภาพแบบ on-demand; file feature production ปิดอยู่ |
| `POST` | `/api/auth/challenge` | Local M365 pre-auth nonce เท่านั้น |
| `POST` | `/api/auth/microsoft-profile-exchange` | Local M365 ID token exchange; production ปิด |
| `GET` | `/api/account/profile` | Restore local profile-only session; production ปิด |
| `POST` | `/api/account/logout` | Logout local profile-only session; production ปิด |
| `GET` | `/api/driver-support/driver`, `/vehicle`, `/vehicles` | Service-to-service endpoints; API key ฝั่ง server เท่านั้น |

Development PHP router รองรับ canonical routes และ legacy `.php` paths; production web server ยังไม่ได้เลือก ต้อง map path แบบ exact และไม่ redirect POST requests รายละเอียด method, input fields, response fields และ HTTP errors อยู่ใน API docs รายไฟล์ ไม่ควรอนุมานจากตารางย่อนี้

### ขอบเขตการยืนยันตัวตนและสิทธิ์

- Local Microsoft Account Profile flow (`challenge` → MSAL nonce → one-time ID token exchange → profile session cookie) ใช้สำหรับ local development เท่านั้น ไม่สร้าง ERP session และไม่ให้สิทธิ์ Driver API โดยทั่วไป ยกเว้น File API สองรายการภายใต้ local allowlist แยกต่างหาก
- Production ต้องใช้ trusted ERP authentication/session context ที่มีอยู่จริง Backend ต้อง derive identity และ enforce role/permission เอง; frontend route/UI checks และ `role`/`posit` ที่แสดงผลไม่ใช่ security boundary
- กำหนดชื่อ role แบบ case-sensitive ที่ได้รับ `driver.read` เป็น `Admin`, `AdminIT` และ `Safety` แล้ว ส่วนการ assign role และ trusted ERP identity/session integration ยังเป็นงาน IT; backend authorization config ที่ว่างปฏิเสธ access โดย default ในเส้นทางที่เรียก policy
- ห้ามเปิด `ACCOUNT_PROFILE_LOCAL_M365_ENABLED` หรือ `DRIVER_FILE_INTEGRATION_ENABLED` ใน production; ห้ามนำ local test account, email, token, nonce หรือ local browser state ไปเป็น production identity
- Driver File API ปัจจุบัน fail-closed ใน production; ต้องได้รับอนุมัติ production file access และเชื่อม trusted ERP auth/authorization ก่อน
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

ใช้ backend `.env.example` และ `docs/backend-configuration.md` เป็น reference โดย provision ค่าจริงจาก IT secret/config management เท่านั้น กลุ่มสำคัญประกอบด้วย `APP_ENV`, `DB_*`, `ERP_API_BASE_URL`, `FRONTEND_URL`, `SESSION_*`, `AUTH_*`, `MICROSOFT_*`, `DRIVER_SUPPORT_*` และ `DRIVER_FILE_INTEGRATION_ENABLED` อย่าคัดลอก local values ไป production

ก่อนเปิด traffic ให้ตรวจ:

- PHP runtime รองรับ `^8.1` และเปิด extensions ที่โค้ดใช้: `pdo_mysql`, `mbstring`, `curl`, `openssl`, `session`, `json`; ตรวจ Composer platform requirements บน PHP SAPI เดียวกับ web request
- `APP_ENV` เป็น `production`; local-only account profile และ file integrations คงปิด; Driver Support คงปิดจนมีอนุมัติ production ครบ
- `DB_USERNAME` เป็น least-privilege/read-only account สำหรับ query ERP ที่อนุมัติ; ห้ามให้ write/schema privileges
- `ERP_API_BASE_URL` เป็น HTTPS origin ตามที่ IT จัดให้; `FRONTEND_URL` เป็น HTTPS origin ที่ตรงตัว ไม่มี path/query/trailing path และ CORS อนุญาตเฉพาะ origin ที่อนุมัติ
- TLS ใช้ทั้ง browser-to-server และ backend upstream requests; หากมี reverse proxy ให้กำหนด trusted proxy headers, HTTPS enforcement, request size/timeouts, rate limits และการกรอง duplicate security headers
- PHP `session.save_path` เขียนได้เฉพาะ runtime identity และอยู่นอก public document root; กำหนด `MICROSOFT_JWKS_CACHE_DIR` เป็น absolute path นอก document root ด้วย restricted permissions
- Log และ monitoring ต้อง redact cookies, authorization headers, API keys, ID token, employee data และ upstream document references

### Web-server routing และ public document root

Production server ยังไม่ได้เลือกและไม่มี deployment path ที่ยืนยันไว้ ให้ IT ทำ route table จาก backend `docs/api-routing.md` โดย:

- map เฉพาะ canonical `/api/...` paths ไปยัง PHP implementation ที่กำหนด คง method, query, body และ required headers เดิม ห้าม redirect POST
- กัน HTTP access ไปยัง repository internals เช่น `config/`, `objects/`, `middleware/`, `tests/`, `docs/`, Composer metadata, `.env*`, `vendor/`, logs, sessions และ cache
- expose เฉพาะ API entry points ที่ได้รับอนุมัติผ่าน route mapping; อย่าตั้ง repository root เป็น public document root และอย่าใช้ development `router.php` แทน production access controls
- ปิด static listing, source/config download, backup/archive access และ PHP execution ใน writable directories

### Writable directories

มีเพียง runtime directories ที่จำเป็นต้อง writable โดย web/PHP process: PHP session storage และ absolute JWKS cache directory ที่อยู่นอก document root ควรสร้างโดย deployment automation/IT และจำกัด permission ตาม service identity ไม่มีการยืนยัน path ของ production log/cache/upload ที่เฉพาะเจาะจงใน release นี้; ห้ามเดา path หรือเปิด writable permission แบบกว้าง

### Smoke test และ rollback

Smoke test หลัง deploy ใน environment ที่ได้รับอนุมัติ:

1. ตรวจ HTTPS certificate, redirect policy, frontend SPA route และ static asset loading
2. เรียก canonical API แบบ unauthenticated ตาม policy แล้วตรวจ expected status/error envelope; ยืนยัน unknown route เป็น 404 และ internal files เข้าจาก HTTP ไม่ได้
3. ตรวจ Driver Search/Detail ด้วยผู้ใช้ที่ผ่าน ERP auth และได้รับสิทธิ์ โดยตรวจ leading zeros, filter, pagination และ CSV behavior โดยไม่เก็บข้อมูลบุคคลใน test artifact
4. ตรวจ image/PDF เฉพาะหลัง IT อนุมัติ trusted file integration; ยืนยัน no-store, MIME, size limit, access denial และไม่มี reference/token ใน browser response/log
5. ทดสอบ login/logout/session expiry และ role denial ตาม production ERP contract; local M365 profile endpoints ต้องยัง unavailable ใน production
6. หากใช้ Driver Support ให้ทดสอบจาก consuming backend ด้วย secret จาก secret store; ยืนยัน frontend ไม่เห็น API key และ consumer enforce driver-level authorization
7. บันทึกผล, timestamp, deployment commit, config version identifier (ห้าม secret) และผู้อนุมัติ

Rollback: IT ต้องเก็บ known-good frontend build/backend release artifact และ config version ก่อน deployment; rollback frontend และ backend ตาม release procedure ของ hosting ที่เลือก, ตรวจ compatibility ของ canonical routes, clear/revoke compromised credentials/session ตาม incident policy, แล้วทำ smoke test ซ้ำ ไม่มี database migration หรือ schema change ที่ระบุใน release นี้ แต่ควรตรวจ change record จริงก่อน rollback

## ความปลอดภัยและข้อจำกัดที่ทราบ

- Production authentication/authorization integration ของ Driver endpoints ยังไม่เสร็จตาม backend docs; อย่าเผยแพร่ endpoints ที่ไม่มีการ enforce authorization
- IT ต้องกำหนด permission mapping และ assign role `Admin` / `AdminIT` / `Safety` ผ่าน ERP ที่เชื่อถือได้ ไม่ใช้ email หรือ Object ID override ใน Production
- Employee image/health document production integration ปิดอยู่; เอกสาร PDF เป็นข้อมูลอ่อนไหว ต้องอนุมัติ upstream permissions, retention/logging, MIME/size controls และ user authorization ก่อนเปิด
- Driver Support ต้องมี production key ที่สุ่มอย่างปลอดภัย, secret storage, rotation/revocation, network restrictions, rate limit, duplicate-header enforcement และ authorization ใน consuming backend
- npm audit มี advisories ตาม release evidence (239 vulnerabilities ใน dependency tree เมื่อใช้ `--omit=dev`, รวม 21 critical); เป็นผล inventory ไม่ใช่หลักฐานว่าแต่ละรายการ exploit ได้หรือไม่ได้ ห้ามกล่าวว่าแก้แล้วหรือ non-exploitable จนกว่าจะมี package-level assessment และ mitigation evidence
- Legacy stack (React 16, CRA 3, Material UI 4 และ PHP target floor 8.1) มีข้อจำกัด compatibility/support; การอัปเกรดต้องเป็นงาน change แยกพร้อม regression/security review ไม่อยู่ใน release นี้
- Backend docs ระบุ PHP 8.1 และ Linux runtime ยังไม่ผ่าน verification; Composer audit ที่ผู้พัฒนารันภายหลังไม่พบ advisory; ควรตรวจซ้ำก่อน go-live
- เอกสาร Backend ได้ปรับเงื่อนไข File API ให้ตรงกันแล้วตามรายงานล่าสุด: local profile session + loopback + tenant/object allowlist ที่ IT อนุมัติ; Production ตอบ 503 แม้เปิด flag
- API contract และ API docs ไม่แทนการตรวจ schema/permissions ใน production database; การตรวจครั้งนี้ไม่เชื่อมฐานข้อมูล production

## IT handover checklist

### IT-owned responsibilities ก่อน deployment

- [ ] ยืนยัน hosting topology, production domain/origins, deployment paths, PHP SAPI/version และ supported operating system
- [ ] ผูก ERP trusted authentication/session context กับทุก Driver endpoint ที่เปิดเผย; ตรวจ authorization server-side สำหรับ search, detail, export และ file endpoints
- [ ] กำหนด permission mapping และ assign role `Admin` / `AdminIT` / `Safety` ผ่าน ERP; ไม่ใช้ user override
- [ ] อนุมัติ production employee image/health-document access, upstream file policy, data handling, limits, retention และ authorization
- [ ] จัด provision SELECT-only database grants และยืนยัน database/table mapping กับ DBA โดยไม่เปิดเผย credentials
- [ ] จัด production ERP API URL และ timeout policy; ยืนยัน backend-to-ERP authentication/response contract
- [ ] กำหนด production frontend CORS origin, HTTPS/TLS, cookie/session flags, CSRF behavior และ trusted proxy behavior
- [ ] กำหนด document root/routing allowlist, internal-file denial, writable paths, ownership/permissions, backups, monitoring และ log redaction
- [ ] อนุมัติ/จัดการ Driver Support production key ผ่าน secret manager พร้อม rotation/revocation, network restrictions และ consumer authorization
- [ ] ให้ security team triage npm advisories ทั้งหมด รวมถึง critical; เลือก remediation หรือบันทึก formal risk acceptance ก่อน go-live
- [ ] ยืนยัน PHP 8.1+/Linux compatibility และ extension availability บน target host; รัน Composer platform checks และ smoke tests
- [ ] เลือก production build-time frontend config จาก approved values โดยไม่ใช้ local M365 profile flow หรือ development bypass

### เกณฑ์รับมอบระบบ

- [ ] API/route/auth/data contracts ได้รับ review โดย frontend, backend, DBA และ IT owners
- [ ] IT มี deployment/runbook, rollback owner, incident/contact route, secret rotation process และ operational monitoring
- [ ] Automated test/build/lint evidence อ้างอิง commit hashes ที่ระบุและ artifact checksums
- [ ] Security findings มี owner, severity, disposition และ deadline หรือ formal risk acceptance
- [ ] UAT ครอบคลุม authorized user, unauthorized user, no file, file error, session expiry และ supported browsers

### เกณฑ์อนุมัติเปิดใช้งานจริง

Go-live ต้องมีการอนุมัติแยกจาก handover: server-side authentication และ authorization พร้อม, roles ที่อนุมัติแล้ว, file policy อนุมัติแล้วหรือปิด, deployment config/HTTPS/CORS/document-root ผ่าน review, vulnerability disposition อนุมัติ, production smoke tests ผ่าน และ business/IT owners ลงนาม acceptance

## ข้อมูล deployment ที่ยังขาด

- Production hostname, frontend/backend origins และ DNS/TLS owners
- Web-server technology/version, PHP SAPI, operating system, deployment directories และ process/service identity
- Production ERP API origin/authentication contract, DB host/port/database grants และ secret manager
- Role values/mapping และ trusted session/identity integration
- Production file-service approval, upstream lifecycle และ retention/log policy
- Driver Support consumers, network topology, production key owner/rotation window
- Browser support matrix, availability/SLO, monitoring/alerting, backup and incident contacts
- Final security audit disposition และ signed UAT/go-live approval
