# คู่มือ API Routing ฝั่ง Frontend

Frontend เรียก SAFE-OP API ด้วย `/api/...` โดยไม่ต่อท้าย `.php` ส่วน Backend เป็นผู้กำหนด mapping ไปยัง PHP entry point

## การใช้งานในเครื่อง (Local)

เปิด Terminal ฝั่ง Backend จาก repository root:

```powershell
php -S 127.0.0.1:8000 -t . router.php
```

เปิดอีก Terminal ที่ Frontend repository root:

```powershell
npm start
```

เปิด Browser ที่ `http://localhost:3000` ไม่ใช้ `127.0.0.1:3000` เพราะ Origin และ Microsoft Redirect URI ต้องตรงกับค่าที่ลงทะเบียน

CRA ใช้ `src/setupProxy.js` ส่ง canonical และ legacy API paths ไปยัง `http://127.0.0.1:8000` โดยรักษา path และ Origin เดิม (`changeOrigin: false`) ไม่ใช้ string proxy ใน `package.json` แล้ว ตัวอย่าง `/api/driver/search` จะไปถึง Backend ด้วย path เดิม Microsoft OAuth URLs ไม่ผ่าน proxy นี้

Local development ใช้ relative URL แบบ same-origin ให้เว้น `REACT_APP_SAFETY_API_URL` ว่างไว้ Browser ส่ง cookie สำหรับ Local Profile ผ่าน proxy ตามปกติ ทั้งสอง server ใช้ loopback เท่านั้น

## การใช้งาน Production

กำหนด `REACT_APP_SAFETY_API_URL` เป็น HTTPS origin ที่ IT อนุมัติ เช่น `https://api.example.invalid` (ตัวอย่างเท่านั้น) ไม่ต่อท้าย `/api` หรือ endpoint path เพราะ Frontend เติม `/api/...` เอง ระบบตรวจค่าที่ไม่ถูกต้องตอน build และต้อง build ใหม่เมื่อเปลี่ยนค่า ไม่ใช้ CRA development proxy บน Production

## API ที่ Frontend ใช้งาน

| Method | Endpoint | การใช้งาน |
|---|---|---|
| GET | `/api/account/profile` | โหลด Local Profile หลัง Refresh |
| POST | `/api/account/logout` | ล้าง Local Profile Session |
| POST | `/api/auth/challenge` | ขอ nonce ก่อน Microsoft sign-in |
| POST | `/api/auth/microsoft-profile-exchange` | แลก Microsoft ID token ครั้งเดียว |
| GET | `/api/driver/search` | ค้นหารายชื่อพนักงานขับรถ |
| GET | `/api/driver/get` | รายละเอียดพนักงาน |
| GET | `/api/driver/profile-image` | โหลดรูปพนักงาน |
| GET | `/api/driver/health-check-document` | เปิด PDF ตรวจสุขภาพเมื่อร้องขอ |

Backend มี `/api/driver/export` สำหรับ CSV แต่ Frontend ปัจจุบันสร้าง Excel จากข้อมูล Registry ฝั่ง client และสร้าง PDF รายบุคคลจาก Driver Detail ไม่ได้เรียก CSV route โดยตรง Legacy ERP login/profile และ account settings ยังใช้ contract เดิม ไม่ใช่ Local Profile API

Production ต้องมี ERP authentication และ server-side authorization ก่อนเปิด Driver endpoints ส่วน File API ยังปิดอยู่ ดู [คู่มือส่งมอบ](it-handover.md) และ Backend `docs/api-routing.md` สำหรับ route map ทั้งหมด
