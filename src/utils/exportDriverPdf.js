import { buildFullName } from 'src/services/driverService';

function valueOrDash(value) {
  return value == null || String(value).trim() === '' ? '-' : String(value).trim();
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function detail(label, value) {
  return [
    '<div class="detail">',
    `<div class="detail-label">${escapeHtml(label)}</div>`,
    `<div class="detail-value">${escapeHtml(valueOrDash(value))}</div>`,
    '</div>'
  ].join('');
}

function section(title, content, className = '') {
  return [
    `<section class="section ${className}">`,
    `<h2>${escapeHtml(title)}</h2>`,
    `<div class="section-content">${content}</div>`,
    '</section>'
  ].join('');
}

export function exportSingleDriverPdf(driver) {
  if (!driver) return;

  const fullName = driver.FULL_NAME || buildFullName(driver);
  const vehicles = Array.isArray(driver.vehicles) ? driver.vehicles : [];
  const vehicleRows = vehicles.map((vehicle) => (
    `<tr><td>${escapeHtml(valueOrDash(vehicle.VH_CODE))
    }</td><td>${escapeHtml(valueOrDash(vehicle.VH_REGIS_PLATE))
    }</td><td>${escapeHtml(valueOrDash(vehicle.VH_REGIS_PROVINCE))
    }</td><td>${escapeHtml(valueOrDash(vehicle.VH_TYPE))}</td></tr>`
  )).join('');
  const emptyVehicles = '<tr><td colspan="4" class="empty">ไม่มีข้อมูลยานพาหนะที่เชื่อมโยงในระบบ</td></tr>';
  const printDate = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  const driverCode = valueOrDash(driver.EMPLOYEE_CODE);
  const fileTitle = `ข้อมูล พขร. - ${driverCode}`.replace(/[\\/:*?"<>|]/g, '-');
  const htmlContent = [
    '<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8" />',
    `<title>${escapeHtml(fileTitle)}</title>`,
    '<style>',
    '@page{size:A4;margin:0}',
    '*{box-sizing:border-box}body{margin:0;padding:14mm;font-family:Tahoma,"Noto Sans Thai",sans-serif;',
    'color:#1d2939;font-size:11px;line-height:1.5;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
    '.masthead{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:14px;',
    'border-bottom:3px solid #2787a0;margin-bottom:16px}.eyebrow{color:#2787a0;font-size:10px;',
    'font-weight:bold;letter-spacing:2px;text-transform:uppercase}.masthead h1{font-size:23px;',
    'line-height:1.25;margin:4px 0;color:#18364a}.masthead p{color:#667085;margin:0;font-size:11px}',
    '.record-meta{text-align:right;color:#667085;font-size:10px}.record-code{display:inline-block;',
    'padding:5px 9px;border-radius:6px;background:#e8f4f7;color:#1e7187;font-size:12px;',
    'font-weight:bold;margin-bottom:5px}.section{border:1px solid #d8e2e8;border-radius:8px;',
    'overflow:hidden;margin:0 0 12px;break-inside:avoid}.section h2{font-size:12px;color:#1e7187;',
    'background:#edf6f8;padding:7px 10px;margin:0;border-bottom:1px solid #d8e2e8}',
    '.section-content{padding:10px}.details{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));',
    'column-gap:20px;row-gap:8px}.detail{min-width:0}.detail-label{font-size:9px;color:#667085;margin-bottom:2px}',
    '.detail-value{font-size:11px;font-weight:600;overflow-wrap:anywhere}',
    'table{width:100%;border-collapse:collapse}th{background:#f5f8fa;color:#475467;font-size:10px}',
    'td,th{padding:7px 8px;border:1px solid #d8e2e8;text-align:left;vertical-align:top}',
    'tr{break-inside:avoid}.empty{text-align:center;color:#667085;padding:12px}',
    '.footer{display:flex;justify-content:space-between;margin-top:14px;padding-top:7px;',
    'border-top:1px solid #d8e2e8;color:#667085;font-size:9px}',
    '@media screen{body{max-width:210mm;margin:24px auto;padding:24px;box-shadow:0 2px 16px #0002}}',
    '@media print{.section{break-inside:avoid}thead{display:table-header-group}}',
    '</style></head><body>',
    '<header class="masthead"><div>',
    '<div class="eyebrow">SHARED DATA / DRIVER INFORMATION</div>',
    '<h1>ข้อมูลพนักงานขับรถ</h1>',
    '<p>รายละเอียดพนักงาน ใบอนุญาตขับขี่ และยานพาหนะที่เชื่อมโยง</p>',
    '</div><div class="record-meta">',
    `<div class="record-code">${escapeHtml(driverCode)}</div>`,
    `<div>วันที่จัดทำ ${escapeHtml(printDate)}</div>`,
    '</div></header>',
    section('ข้อมูลพนักงานและการจ้างงาน', [
      '<div class="details">',
      detail('ชื่อ-นามสกุล', fullName),
      detail('รหัสพนักงาน', driver.EMPLOYEE_CODE),
      detail('ประเภทพนักงาน', driver.EMPLOYEE_TYPE),
      detail('ตำแหน่ง', driver.POSIT),
      detail('ชื่อลูกค้า (เต็ม)', driver.CUSTOMER_FULL_NAME),
      detail('ชื่อลูกค้า (ย่อ)', driver.CUSTOMER_SHORT_NAME),
      detail('รหัสลูกค้า', driver.M_CUSTOMER),
      detail('วันที่เริ่มงาน', driver.REGISTOR),
      '</div>'
    ].join('')),
    section('ใบอนุญาตขับขี่', [
      '<div class="details">',
      detail('เลขที่ใบขับขี่', driver.DRIVER_LC_NO),
      detail('ประเภทใบขับขี่', driver.DRIVER_LC_TYPE),
      detail('วันหมดอายุใบขับขี่', driver.DRIVER_LC_EXP),
      '</div>'
    ].join('')),
    section('ยานพาหนะที่เชื่อมโยง', [
      '<table><thead><tr><th>รหัสรถ</th><th>ทะเบียน</th><th>จังหวัด</th><th>ประเภทรถ</th></tr></thead>',
      `<tbody>${vehicles.length ? vehicleRows : emptyVehicles}</tbody></table>`
    ].join('')),
    section('สุขภาพและการอัปเดตข้อมูล', [
      '<div class="details">',
      detail('วันที่ตรวจสุขภาพล่าสุด', driver.HEALTHCHECKUP_DATE),
      detail('อัปเดตข้อมูลล่าสุด', driver.UDATE),
      '</div>'
    ].join('')),
    '<footer class="footer"><span>ผู้จัดทำ: แผนก Safety Control</span>',
    `<span>ข้อมูลพนักงาน ${escapeHtml(driverCode)}</span></footer>`,
    '<script>window.onload=function(){window.focus();window.print();};</script>',
    '</body></html>'
  ].join('');

  const printWindow = window.open('', '_blank', 'width=900,height=700');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  }
}

export default exportSingleDriverPdf;
