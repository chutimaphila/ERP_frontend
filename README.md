# SAFE-OP Frontend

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

ผล Release ล่าสุดที่ได้รับ: Frontend 123/123 tests ผ่าน, ESLint 0 errors / 9 warnings, build ผ่านด้วย synthetic configuration และ Local UAT 25/25 ตาม Checklist ที่ผู้พัฒนายืนยัน ไม่ได้รันซ้ำในงานเอกสารนี้

## เอกสารสำหรับนักพัฒนาและ IT

- [คู่มือ Deployment และ IT Handover](docs/it-handover.md)
- [คู่มือ API Routing](docs/api-routing.md)
- [คู่มือ Microsoft 365 และ Account Profile](docs/account-profile-api.md)

## สถานะความปลอดภัยและการส่งมอบ

พร้อมส่งมอบเพื่อ Integration แต่ยังไม่พร้อม Production go-live: IT ต้องเชื่อม trusted ERP authentication, บังคับ authorization ฝั่ง Backend, assign role `Admin` / `AdminIT` / `Safety`, ตั้ง Server และอนุมัติ File API ก่อนเปิดใช้งานจริง Frontend route guard ไม่ใช่ security boundary

ผล `npm audit` พบ 246 vulnerabilities และ `npm audit --omit=dev` พบ 239 (21 critical) ต้องประเมินและแก้ไขหรืออนุมัติความเสี่ยงก่อน go-live ห้ามถือว่า build ผ่านแล้วปลอดภัย และไม่ควรใช้ `npm audit fix --force` โดยไม่มีแผน compatibility/regression review
