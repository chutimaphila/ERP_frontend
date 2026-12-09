# NEWERP Frontend

ระบบ Driver Information สำหรับเจ้าหน้าที่ความปลอดภัย (จป.) เชื่อมข้อมูลจาก ERP แบบอ่านอย่างเดียว (Read-only) พัฒนาด้วย React และ Material Kit Pro React

## ความสามารถของระบบ

- แสดงรายชื่อ ค้นหา กรอง และ Refresh ข้อมูลพนักงานขับรถ
- แสดงรายละเอียดพนักงาน ใบขับขี่ ลูกค้า และรถที่เกี่ยวข้อง
- Export Excel จาก Registry และ PDF รายบุคคล
- แสดงรูปพนักงานและเปิด PDF ตรวจสุขภาพผ่าน Backend File API
- Microsoft 365 Login และ Account Profile สำหรับ Local Development

## Technology Stack

| รายการ | Version |
|---|---|
| React / React DOM | 16.13.1 |
| React Scripts | 3.4.4 (installed/locked) |
| Node.js | 16.20.2 |
| npm | 8.19.4 |
| Material UI | 4.9.9 |
| React Router | v5 |
| MSAL Browser / React | 2.39.0 / 1.5.13 |

ใช้ `package-lock.json` เป็นแหล่งอ้างอิง dependency versions ไม่อัปเกรดโดยไม่มีการทดสอบและอนุมัติ

## เริ่มต้นใช้งานในเครื่อง

1. ติดตั้ง dependencies ด้วย `npm ci` จาก Frontend repository root
2. คัดลอก `.env.example` เป็น `.env` และตั้ง Microsoft app registration สำหรับ Local ที่ IT อนุมัติ
3. เปิด Backend ด้วย `php -S 127.0.0.1:8000 -t . router.php` จาก Backend repository root
4. รัน `npm start` จาก Frontend repository root แล้วเปิด `http://localhost:3000`

ตัวอย่างค่าที่เกี่ยวข้องกับ Local Microsoft login (ไม่ใช่ค่าจริง):

```dotenv
REACT_APP_SAFETY_API_URL=
REACT_APP_DEV_MSAL_AUTH=true
REACT_APP_DEV_AUTH_BYPASS=false
REACT_APP_MSAL_CLIENT_ID=<local-client-id>
REACT_APP_MSAL_TENANT_ID=<tenant-id>
REACT_APP_MSAL_REDIRECT_URI=http://localhost:3000
```

ตรวจ `.env.example` และ app registration จริงก่อนใช้งาน ห้าม commit `.env` หรือใส่ secret ใน `REACT_APP_*` เพราะค่าจะถูกฝังใน JavaScript bundle

## โครงสร้างที่ควรรู้

| Path | หน้าที่ |
|---|---|
| `src/config/` | การตั้งค่า API และ environment |
| `src/setupProxy.js` | Local development proxy |
| `src/services/driverService.js` | เรียก Driver API และ Binary File API |
| `src/views/safety/DriverDetailView/` | รายละเอียดพนักงานและ File Viewer |
| `src/auth/` | การยืนยันตัวตนฝั่ง Frontend |
| `docs/` | คู่มือ API และส่งมอบระบบ |

## การทดสอบและ Build

```powershell
npm test -- --watchAll=false
npm run build
```

Build output อยู่ใน `build/` ต้องกำหนด HTTPS API origin และค่าที่ IT อนุมัติก่อน build จริง ปิด development authentication flags ใน Production และไม่ใช้ CRA proxy บน Server

ผล verification ของ source checkpoint `b1f8b712022239547d6c14d522943af94bcafe4a` ที่รันวันที่ 2 ธันวาคม 2026: Jest 18 suites / 145 tests ผ่าน, ESLint 0 errors / 9 warnings, synthetic production build ผ่าน และ `npm audit` รายงาน 246 vulnerability findings (เมื่อใช้ `--omit=dev` เหลือ 239) ตัวเลข audit เป็น dependency inventory ไม่ใช่ข้อยืนยันว่าแต่ละ finding อยู่ใน bundle หรือ exploit ได้; ต้องให้ IT/security triage ก่อน go-live ส่วน Browser UAT 25/25 เป็นผลที่ผู้ทดสอบรายงานก่อนหน้านี้และไม่ได้รันซ้ำใน verification รอบนี้

## เอกสารสำหรับนักพัฒนาและ IT

- [คู่มือ Deployment และ IT Handover](docs/it-handover.md)
- [NEWERP FTPS Deployment](docs/deployment.md)
- [คู่มือ API Routing](docs/api-routing.md)
- [คู่มือ Microsoft 365 และ Account Profile](docs/account-profile-api.md)

## สถานะความปลอดภัยและการส่งมอบ

ส่งมอบเพื่อให้ IT เตรียม integration ได้ แต่ยังไม่อนุมัติ Production go-live: Backend ใช้ Microsoft ID token challenge/exchange และ session cookie; `STANDALONE_ERP_AUTH_ENABLED=false` และ `ERP_ACCOUNT_ELIGIBILITY_POLICY=deny_all` เป็นค่าเริ่มต้น Production ใช้ registration `TEAMKPNSYSTEM`; Local development ใช้ Development App Registration แยกต่างหาก IT ต้องยืนยัน URL, redirect URI, cookie/CORS/CSRF/session topology และอนุมัตินโยบาย `mapped_user` ก่อนเปิด authentication

Backend เป็นผู้คำนวณ effective permissions; roles แบบ exact/case-sensitive `Account`, `Operation`, `Marketing`, `Maintenance`, `Admin`, `AdminHR`, `Managing Director`, `Safety` และ `AdminIT` ได้ `driver.read` ส่วน role อื่นถูกปฏิเสธ Frontend route guard เป็นเพียง UX control ไม่ใช่ security boundary Employee File integration ปิดโดยค่าเริ่มต้นและยังรอหลักฐาน/อนุมัติ upstream file access

ผล audit วันที่ 2 ธันวาคม 2026: `npm audit` พบ 246 findings (9 low, 129 moderate, 87 high, 21 critical); `npm audit --omit=dev` พบ 239 (9 low, 129 moderate, 80 high, 21 critical) และคืน exit code 1 ตาม findings ห้ามถือว่าการ build ผ่านยืนยันความปลอดภัยของ dependencies ต้องให้ IT/security ตรวจ advisory, dependency path และผลกระทบต่อ shipped bundle ก่อน go-live ไม่มีการรัน `npm audit fix`
