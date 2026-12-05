import {
  buildDriverAddress,
  buildFullName
} from 'src/services/driverService';
import { formatDateToAD } from 'src/utils/dateConverter';

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formField(label, value) {
  return `<div class="field"><span>${escapeHtml(label)}</span><span class="field-value">${escapeHtml(value || '')}</span></div>`;
}

export function buildDriverHistoryDocumentHtml(driver, options = {}) {
  if (!driver) return '';

  const { photoUrl = '', signatureDataUrl = '' } = options;
  const fullName = driver.FULL_NAME || buildFullName(driver);
  const customerName = [driver.CUSTOMER_FULL_NAME, driver.CUSTOMER_SHORT_NAME]
    .filter(Boolean)
    .join(' / ');
  const vehiclePlates = Array.isArray(driver.vehicles)
    ? driver.vehicles.map((vehicle) => vehicle.VH_REGIS_PLATE).filter(Boolean).join(', ')
    : '';
  const photoMarkup = photoUrl
    ? `<img class="photo" src="${escapeHtml(photoUrl)}" alt="รูปผู้ประจำรถ" />`
    : '<div class="photo-placeholder">รูปผู้ประจำรถ</div>';
  const signatureMarkup = signatureDataUrl
    ? `<img class="signature" src="${escapeHtml(signatureDataUrl)}" alt="ลายเซ็นผู้รายงาน" />`
    : '';

  return [
    '<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    '<title>แบบประวัติผู้ประจำรถ</title>',
    '<style>',
    '@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;padding:16mm 18mm 14mm;',
    'font-family:Tahoma,"Noto Sans Thai",sans-serif;color:#222;font-size:11px;line-height:1.8}',
    'h1{font-size:17px;font-weight:500;text-align:center;margin:0 0 8px}',
    '.photo-wrap{height:150px;display:flex;justify-content:center;margin:0 auto 12px}',
    '.photo,.photo-placeholder{width:112px;height:150px;object-fit:cover;object-position:center top}',
    '.photo-placeholder{display:flex;align-items:center;justify-content:center;background:#f1f3f5;',
    'color:#667085;text-align:center;border:1px solid #d0d5dd;font-size:10px}',
    'p{margin:7px 0}.field{display:flex;align-items:baseline;gap:6px;margin:8px 0 8px 32px}',
    '.field-value{flex:1;min-width:60px;border-bottom:1px dotted #555;padding:0 4px;min-height:20px}',
    '.signature-area{position:relative;display:flex;justify-content:flex-end;align-items:flex-end;',
    'min-height:95px;margin:20px 35px 0}.signature{position:absolute;width:190px;height:70px;',
    'object-fit:contain;right:82px;bottom:22px}.signature-label{text-align:center;width:235px;',
    'border-top:1px dotted #555;padding-top:2px}',
    '.footer{position:fixed;left:18mm;right:18mm;bottom:8mm;display:flex;justify-content:space-between;',
    'border-top:1px solid #d0d5dd;padding-top:5px;font-size:9px;color:#555}',
    '@media screen{body{max-width:210mm;min-height:297mm;margin:16px auto;padding:16mm 18mm 14mm;',
    'box-shadow:0 2px 16px #0002;background:#fff}}@media print{.footer{position:fixed}}',
    '</style></head><body>',
    '<h1>แบบประวัติผู้ประจำรถ</h1>',
    `<div class="photo-wrap">${photoMarkup}</div>`,
    `<p>ชื่อผู้ได้รับใบอนุญาตประกอบการขนส่ง ${escapeHtml(customerName)}</p>`,
    `${formField('ประเภทใบอนุญาตประกอบการขนส่ง', '')}`,
    `${formField('ใบอนุญาตประกอบการขนส่ง เลขที่', '')}`,
    '<p>ขอรายงานประวัติผู้ประจำรถ ดังนี้</p>',
    `${formField('ชื่อ-นามสกุล', fullName)}`,
    `${formField('เมื่อวันที่เริ่มงาน', formatDateToAD(driver.REGISTOR))}`,
    `${formField('เข้าทำงานในตำแหน่งหน้าที่', driver.POSIT)}`,
    `${formField('รหัสพนักงาน', driver.EMPLOYEE_CODE)}`,
    '<p>ข้อมูลใบอนุญาตและยานพาหนะ</p>',
    `${formField('ใบอนุญาตขับขี่ เลขที่', driver.DRIVER_LC_NO)}`,
    `${formField('ออกโดยนายทะเบียนประจำจังหวัด', driver.DRIVER_LC_ISSUE_LOCA)}`,
    `${formField('เลขบัตรประจำตัวประชาชน', driver.IDENNO)}`,
    `${formField('ที่อยู่ผู้ประจำรถ', buildDriverAddress(driver))}`,
    `${formField('ทะเบียนรถ', vehiclePlates)}`,
    `${formField('ผู้ขับรถ ประเภท', '')}`,
    `${formField('ชนิดที่', '')}`,
    `<div class="signature-area">${signatureMarkup}<div class="signature-label">(ลงชื่อ) ผู้รายงาน</div></div>`,
    `<footer class="footer"><span>${escapeHtml(fullName)}</span><span>รหัสพนักงาน ${escapeHtml(driver.EMPLOYEE_CODE || '')}</span></footer>`,
    '</body></html>'
  ].join('');
}

export default buildDriverHistoryDocumentHtml;
