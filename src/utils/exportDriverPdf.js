import { buildFullName } from 'src/services/driverService';
import { evaluateLicense } from 'src/utils/expiryDate';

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

function cell(label, value) {
  return `<tr><td class="label">${escapeHtml(label)
  }</td><td>${escapeHtml(valueOrDash(value))}</td></tr>`;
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
  const emptyVehicles = '<tr><td colspan="4">ไม่มีข้อมูลยานพาหนะที่เชื่อมโยงในระบบ</td></tr>';
  const licenseStatus = evaluateLicense(driver.DRIVER_LC_EXP);
  const printDate = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  const htmlContent = [
    '<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8" />',
    `<title>Driver Profile ${escapeHtml(valueOrDash(driver.EMPLOYEE_CODE))}</title>`,
    '<style>',
    '@page{size:A4;margin:16mm}body{font-family:Tahoma,sans-serif;color:#1f2937;font-size:13px;line-height:1.5}',
    'h1{color:#1e3a8a;font-size:20px}.section{margin:16px 0}.section-title{background:#eff6ff;',
    'color:#1e3a8a;font-weight:bold;padding:6px 10px;margin-bottom:8px}',
    'table{width:100%;border-collapse:collapse}td,th{padding:6px 8px;border:1px solid #d1d5db;',
    'text-align:left;vertical-align:top}.label{width:30%;font-weight:bold;background:#f9fafb}',
    '</style></head><body>',
    '<h1>ข้อมูลพนักงานขับรถ</h1>',
    '<p>ผู้จัดทำ: แผนก Safety Control</p>',
    `<p>รหัสพนักงาน: <strong>${escapeHtml(valueOrDash(driver.EMPLOYEE_CODE))
    }</strong> วันที่จัดทำ: ${escapeHtml(printDate)}</p>`,
    '<div class="section"><div class="section-title">ข้อมูลพนักงานและลูกค้า</div><table>',
    cell('ชื่อ-นามสกุล', fullName),
    cell('ประเภทพนักงาน', driver.EMPLOYEE_TYPE),
    cell('ตำแหน่ง', driver.POSIT),
    cell('ชื่อลูกค้า (เต็ม)', driver.CUSTOMER_FULL_NAME),
    cell('ชื่อลูกค้า (ย่อ)', driver.CUSTOMER_SHORT_NAME),
    cell('รหัสลูกค้า', driver.M_CUSTOMER),
    '</table></div>',
    '<div class="section"><div class="section-title">ใบอนุญาตขับขี่</div><table>',
    cell('เลขที่ใบขับขี่', driver.DRIVER_LC_NO),
    cell('ประเภทใบขับขี่', driver.DRIVER_LC_TYPE),
    cell('วันหมดอายุใบขับขี่', driver.DRIVER_LC_EXP),
    cell('สถานะใบขับขี่', licenseStatus.label),
    '</table></div>',
    '<div class="section"><div class="section-title">ยานพาหนะที่เชื่อมโยง</div><table>',
    '<tr><th>รหัสรถ</th><th>ทะเบียน</th><th>จังหวัด</th><th>ประเภทรถ</th></tr>',
    vehicles.length ? vehicleRows : emptyVehicles,
    '</table></div>',
    '<div class="section"><div class="section-title">สุขภาพและการอัปเดตข้อมูล</div><table>',
    cell('วันที่ตรวจสุขภาพล่าสุด', driver.HEALTHCHECKUP_DATE),
    cell('อัปเดตข้อมูลล่าสุด', driver.UDATE),
    '</table></div>',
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
