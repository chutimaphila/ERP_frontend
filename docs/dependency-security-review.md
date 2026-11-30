# SAFE-OP Frontend Dependency Security Review

วันที่ตรวจ: 2026-11-30  
Repository: `E:\ERP_frontend`  
Baseline: Node.js 16.20.2, npm 8.19.4, lockfile v2

## Executive assessment

**ยังไม่ควรอนุมัติส่งมอบ production จากผล audit ชุดนี้เพียงอย่างเดียว**: ผลที่ตรวจยืนยันไว้มี 246 vulnerability findings โดย 20 รายการเป็น Critical และ `npm audit --omit=dev` ยังรายงาน 239 findings รวม Critical 20 รายการ ตัวเลขนี้บ่งชี้ว่าความเสี่ยงจำนวนมากอยู่ใน dependency graph ที่ npm จัดเป็น non-development แต่ยังไม่บอกว่าแต่ละรายการอยู่ใน browser bundle, build tooling หรือ server ที่ deploy จริง

ต้องได้ `npm audit --json` ทั้งสองชุดพร้อมชื่อ advisory, package path, affected range, `isDirect` และ `dev` flag ก่อนอนุมัติหรือเลือกเวอร์ชันแก้ไข เอกสารนี้ไม่คาดเดา package/advisory ที่ audit ไม่ได้แสดง และไม่เสนอให้อัปเกรดนอก ERP baseline โดยพลการ

## Audit evidence and limitation

| รายการ | ผล |
|---|---:|
| `npm audit` | 246 findings; Critical 20 |
| `npm audit --omit=dev` | 239 findings; Critical 20 |
| High severity counts | Not provided in supplied summary |
| ส่วนต่างเมื่อ omit dev | 7 findings |
| รันซ้ำใน environment นี้ | ไม่สำเร็จ: npm shim แจ้งว่าไม่มี Node version ที่ active; direct npm CLI ใช้ไม่ได้ใน sandbox |

จำนวนข้างต้นเป็นผล audit ที่ส่งมาเพื่อ review ไม่ใช่การรันซ้ำในรอบนี้ จึงไม่มีข้อมูลชื่อ advisory, package, direct/transitive split หรือจำนวน High มาให้ตรวจเทียบ ความต่าง 7 หมายถึงจำนวน finding ที่หายไปเมื่อ omit `dev` ตาม output ที่ให้มาเท่านั้น ไม่ควรตีความว่า 239 รายการอยู่ใน browser runtime

`npm audit --omit=dev` พิจารณาการจัดประเภท dependency ตาม manifest/lockfile ไม่ได้ยืนยันว่าโค้ดจะถูกรวมใน production bundle หรือมี reachable vulnerable path จริง โดยเฉพาะ `react-scripts` ซึ่งอยู่ใน `dependencies` ของ repository นี้ แม้หน้าที่หลักเป็น build และ development server

## Exposure verified from source and production build

| Dependency / locked version | Classification | Evidence and impact |
|---|---|---|
| `axios@0.19.2` | Browser runtime; direct | ใช้ใน API clients (`src/utils/axios.js`, `src/utils/safetyApiClient.js`) และปรากฏใน production source map/bundle chunk `6.f630aecf`. หาก audit ผูก finding กับเวอร์ชันนี้ ให้ถือว่ามี production browser exposure จนกว่าจะตรวจ advisory และ code path ครบ |
| `jwt-decode@2.2.0` | Browser runtime; direct | ใช้โดย `src/services/authService.js` และปรากฏใน production bundle chunk `6.f630aecf`. การ decode claim ฝั่ง client ไม่ได้ให้สิทธิ์ authorization แต่ package ยังคงเป็น shipped code และ finding ที่เกี่ยวข้องต้อง triage |
| `@azure/msal-browser@2.39.0`, `@azure/msal-react@1.5.13` | Authentication / security; direct | ใช้ใน MSAL configuration, provider, login result bridge และ account UI. เป็น auth-critical dependency; ต้อง map advisory ของ audit กับ resolved transitive chain ก่อน release. ไม่ได้เปลี่ยนเวอร์ชันตาม ERP baseline ใน review นี้ |
| `react-scripts@3.4.4` → `webpack-dev-server@3.11.0` | Build-time / development server; direct root + transitive | Lockfile แสดง chain นี้; `react-scripts` อยู่ใน `dependencies` จึงอาจยังปรากฏใน `--omit=dev`. ผล audit ที่ชี้ chain นี้ต้องประเมินกับเครื่อง dev/CI ที่รัน dev server ไม่ควรเหมารวมว่าเป็น browser exposure |
| `jsonwebtoken@8.5.1` | Development-only / build exposure to verify | ใช้โดย `src/mock/accountMock.js`; mock ถูกโหลดผ่าน `src/mock/loadDevelopmentMock.js` ที่มีเงื่อนไข `NODE_ENV === 'development'`. ไม่พบ `jsonwebtoken` ใน production bundle source maps ที่ตรวจ จึงไม่พบหลักฐานว่า shipped ไป browser ใน build ปัจจุบัน แต่ audit path และ build configuration ยังต้องยืนยันก่อนจัดว่าไม่มี production risk |
| `prismjs@1.23.0` | Installed but unused (current app) | มีใน manifest/lockfile แต่ไม่พบ source reference และไม่พบใน production bundle source maps หลังลบ demo/Prism code. ยังอาจเป็น dependency ของ tooling หรือมีประโยชน์กับ ERP reusable documentation component จึงเป็นรายการให้ IT ยืนยันก่อนนำออก |
| `react-markdown@4.3.1` | Installed but unused (current app) | มีใน manifest/lockfile แต่ไม่พบ source reference และไม่พบใน production bundle source maps. อาจถูกพิจารณาสำหรับ ERP reusable content/markdown view; คงไว้จน IT ยืนยันการใช้งานในอนาคต |

Production bundle source maps ที่ตรวจมี `axios` และ `jwt-decode`; ไม่พบ `prismjs`, `react-markdown` หรือ `jsonwebtoken` ใน bundle maps ชุดปัจจุบัน ข้อสรุปนี้จำกัดเฉพาะ build ที่มีอยู่ขณะตรวจ และไม่แทนการตรวจ deploy artifact จริง

## Direct and transitive findings

ผลรวม audit ที่ได้รับไม่มีรายละเอียด `isDirect` หรือ dependency path จึงยังระบุจำนวนหรือชื่อ direct/transitive findings ไม่ได้อย่างถูกต้อง จาก source/lockfile ยืนยันได้ว่ารายการต่อไปนี้เป็น direct dependencies ใน manifest: `axios`, `jwt-decode`, `@azure/msal-browser`, `@azure/msal-react`, `react-scripts`, `prismjs` และ `react-markdown`. `webpack-dev-server` เป็น transitive dependency ใต้ `react-scripts`.

การเป็น transitive dependency ไม่ได้ทำให้ finding ปลอดภัย หาก package อยู่ใน production bundle หรือเครื่อง/บริการที่เปิดรับ request ก็ยังมีความเสี่ยง ต้องได้ full dependency path และตรวจ exploit preconditions ของแต่ละ advisory ก่อนจำแนกเป็นแก้ก่อน production, จำกัด environment หรือรับความเสี่ยง

## Delivery decisions

### ต้องปิดก่อน Production

- ขอและจัดเก็บผล JSON เต็มของ `npm audit` และ `npm audit --omit=dev` จาก Node.js 16.20.2 / npm 8.19.4 ที่ยืนยันไว้ โดยไม่เรียก `npm audit fix`.
- Triage Critical ทั้ง 20 รายการที่ยังอยู่ใน `--omit=dev` ก่อน deploy; ห้ามตีความเป็น safe จากการเป็น transitive หรือจากการไม่อยู่ใน source imports โดยยังไม่ตรวจ dependency path และ affected code.
- ตรวจ findings ของ `axios`, MSAL, `jwt-decode` และ chain ที่สร้าง production bundle เป็นลำดับแรก เพราะเกี่ยวกับ API transport, authentication หรือ client runtime.
- ตรวจ deploy artifact จริงว่ามี source maps หรือ development artifacts ที่ไม่ควรเผยแพร่หรือไม่; bundle build ปัจจุบันมี `.map` files.

### ต้องขออนุมัติ IT ก่อนเปลี่ยน

- ขอ IT ยืนยัน ERP baseline/patch target สำหรับทุก Critical และ High finding ที่เกี่ยวกับ direct runtime packages, MSAL/authentication และ resolved transitive chain. รักษา React 16.13.1, `react-scripts` baseline และ MSAL versions ตามข้อกำหนดจนกว่าจะอนุมัติ.
- ขอ IT ตัดสินใจว่าจะคงหรือนำ `prismjs` และ `react-markdown` ออกจาก baseline หลังยืนยันว่าไม่มี ERP reusable component/module ต้องใช้.
- หาก remediation ต้องเปลี่ยน dependency ที่อยู่ใน ERP baseline หรือมี peer compatibility impact ให้ยืนยัน resolved target versions และ regression scope ก่อนแก้ package files.

## Scope and files

Review-only ด้าน dependency: ไม่มีการแก้ `package.json`, `package-lock.json`, source code หรือการติดตั้ง/ถอน/อัปเกรด dependency. รายงานนี้เป็นไฟล์ใหม่สำหรับส่งต่อ IT.
