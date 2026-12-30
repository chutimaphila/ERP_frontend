/**
 * "ใบส่งบัญชี" of an extra vehicle's day (2026-12-28): pure helpers and the printed page (no React,
 * no API). OP hands the paper / PDF to accounting themselves.
 */
import { extraLabel } from 'src/utils/extraVehicle';
import { thaiDate, thaiDateTime } from '../TripManagementView/tripRows';

/** KPN DRIVER checks the bank against the same list (ExtraPaymentSlips::BANKS). */
export const BANKS = [
  'กสิกรไทย', 'ไทยพาณิชย์', 'กรุงเทพ', 'กรุงไทย', 'กรุงศรีอยุธยา', 'ทหารไทยธนชาต', 'ออมสิน', 'ธ.ก.ส.',
  'อาคารสงเคราะห์', 'ยูโอบี', 'ซีไอเอ็มบี ไทย', 'แลนด์ แอนด์ เฮ้าส์', 'เกียรตินาคินภัทร', 'ทิสโก้',
  'ไทยเครดิต', 'อิสลามแห่งประเทศไทย'
];

const digits = (value) => String(value || '').replace(/[\s-]+/g, '');

/**
 * What is still wrong in the form
 * ({ bank, branchCode, accountNumber, accountName, phone } → text).
 */
export function slipErrors({
  bank, branchCode, accountNumber, accountName, phone
}) {
  const errors = {};
  if (!BANKS.includes(bank)) errors.bank = 'เลือกธนาคาร';
  if (digits(branchCode) && !/^\d{1,10}$/.test(digits(branchCode))) errors.branchCode = 'ใส่ตัวเลข';
  if (!/^\d{10,15}$/.test(digits(accountNumber))) errors.accountNumber = 'ใส่ตัวเลข 10–15 หลัก';
  if (!String(accountName || '').trim()) errors.accountName = 'ใส่ชื่อบัญชี';
  if (digits(phone) && !/^0\d{8,9}$/.test(digits(phone))) errors.phone = 'เบอร์โทรไม่ถูกต้อง';
  return errors;
}

/** "1234567890" → "123-4-56789-0"; other lengths as they are. */
export function accountText(number) {
  const value = String(number || '');
  return /^\d{10}$/.test(value)
    ? `${value.slice(0, 3)}-${value.slice(3, 4)}-${value.slice(4, 9)}-${value.slice(9)}`
    : value;
}

/** 182311 → "178 KB". */
export function sizeText(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** "0812345678" → "081-234-5678". */
export function phoneText(number) {
  const value = String(number || '');
  return /^0\d{9}$/.test(value) ? `${value.slice(0, 3)}-${value.slice(3, 6)}-${value.slice(6)}` : value;
}

export const confirmedRounds = (vehicle) => vehicle.rounds.filter((round) => round.status === 'confirmed');

export const roundText = (round) => `${round.direction === 'out' ? 'ออก' : 'เข้า'} ${round.roundTime || '-'}`;

/** The slip as label / text pairs and rows: the same on screen and on paper. */
export function slipContent({ slip, vehicle }) {
  const { link } = vehicle;
  const plate = link && link.plate && link.plate !== vehicle.busNo ? ` · ทะเบียน ${link.plate}` : '';
  const rounds = confirmedRounds(vehicle);
  return {
    madeAt: `${thaiDateTime(slip.at)} น.`,
    facts: [
      ['บริษัท', slip.company],
      ['วันที่วิ่ง', thaiDate(slip.date)],
      ['รถ', `${extraLabel(vehicle.extraNo)} (${vehicle.busNo})${plate}`],
      ['คนขับ', (link && link.driverName) || slip.accountName]
    ],
    rows: rounds.map((round) => [
      roundText(round),
      round.route || '-',
      round.confirmedAt ? `${thaiDateTime(round.confirmedAt)} น.` : '-'
    ]),
    total: `${rounds.length} เที่ยว`,
    bank: slip.branchCode ? `${slip.bank} · สาขา ${slip.branchCode}` : slip.bank,
    files: (slip.files || []).map((file) => file.name),
    account: accountText(slip.accountNumber),
    holder: slip.phone ? `${slip.accountName} · โทร ${phoneText(slip.phone)}` : slip.accountName,
    by: slip.by || '-',
    // the driver's end-of-day signature (2026-12-30) · null = not signed yet
    signature: slip.signature || null
  };
}

const escapeHtml = (value) => String(value == null ? '' : value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

/** The slip as a whole A4 document for printHtml. */
export function slipHtml(source) {
  const slip = slipContent(source);
  const facts = slip.facts.map(([label, value]) => (
    `<div><span>${escapeHtml(label)}</span> <b>${escapeHtml(value)}</b></div>`
  )).join('');
  const rows = slip.rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('');
  return `<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><title>${escapeHtml(`ใบสรุปเที่ยวรถเสริม ${source.slip.company} ${source.vehicle.busNo} ${source.slip.date}`)}</title>
<style>
@page { size: A4; margin: 16mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: "Sarabun", "Leelawadee UI", "Tahoma", sans-serif; font-size: 14px; color: #111827; }
.head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #111827; padding-bottom: 8px; }
h1 { font-size: 20px; margin: 0; }
small, span { color: #475569; }
.facts { display: grid; grid-template-columns: 1fr 1fr; grid-gap: 6px 20px; margin: 14px 0; }
table { border-collapse: collapse; width: 100%; }
th, td { border: 1px solid #CBD5E1; padding: 6px 8px; text-align: left; }
th { background: #F1F5F9; }
.total td { background: #F8FAFC; font-weight: 700; }
.account { border: 2px solid #111827; border-radius: 8px; padding: 12px 16px; margin: 16px 0; page-break-inside: avoid; }
.account strong { display: block; font-size: 24px; margin: 2px 0; }
.sign { width: 260px; margin: 28px 0 12px auto; text-align: center; page-break-inside: avoid; }
.sign .line { height: 70px; border-bottom: 1px dotted #111827; display: flex; align-items: flex-end; justify-content: center; }
.sign img { max-width: 240px; max-height: 66px; }
</style></head><body>
<div class="head"><div><b style="font-size:18px">กุ้งพัฒนา</b><br><small>K-PATT</small></div><div style="text-align:right"><h1>ใบสรุปเที่ยวรถเสริม</h1><small>วันที่ทำ ${escapeHtml(slip.madeAt)}</small></div></div>
<div class="facts">${facts}</div>
<table><thead><tr><th>รอบ</th><th>สายวิ่ง</th><th>ยืนยันเมื่อ</th></tr></thead><tbody>${rows}<tr class="total"><td colspan="2">รวม</td><td>${escapeHtml(slip.total)}</td></tr></tbody></table>
<div class="account"><small>บัญชีรับเงิน</small><br>${escapeHtml(slip.bank)}<strong>${escapeHtml(slip.account)}</strong>${escapeHtml(slip.holder)}</div>
${slip.files.length ? `<p>📎 เอกสารแนบ ${slip.files.length} ไฟล์: ${escapeHtml(slip.files.join(', '))}</p>` : ''}
<div class="sign"><div class="line">${slip.signature ? `<img src="${escapeHtml(slip.signature.url)}" alt="ลายเซ็นคนขับ">` : ''}</div><div>คนขับ${slip.signature && slip.signature.name ? ` (${escapeHtml(slip.signature.name)})` : ''}</div>${slip.signature && slip.signature.at ? `<small>เซ็นเมื่อ ${escapeHtml(thaiDateTime(slip.signature.at))} น.</small>` : '<small>ยังไม่ได้เซ็นในลิงก์</small>'}</div>
<span>ผู้ทำ: ${escapeHtml(slip.by)}</span>
</body></html>`;
}
