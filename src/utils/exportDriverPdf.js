import { reportHeading, reportNotice, reportWatermark } from './reportBranding';
import { parseToADDate } from 'src/utils/dateConverter';
import { buildDriverAddress } from 'src/services/driverService';

const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];
const TRANSPORT_LICENSE_HOLDERS = 'บริษัท กุ้งพัฒนา ทรานสปอร์ต จำกัด และ บริษัท กุ้งพัฒนา โลจิสติกส์ จำกัด';
const TRANSPORT_LICENSE_TYPE = 'รถโดยสารไม่ประจำทาง';
const TRANSPORT_LICENSE_NUMBERS = 'ชบ 2/2564 และ ชบ 60/2566';
export const A4_PREVIEW_WIDTH_PX = (210 / 25.4) * 96;
export const A4_PREVIEW_HEIGHT_PX = (297 / 25.4) * 96;

function cssPixels(value) {
  return `${Number(value.toFixed(2))}px`;
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanText(value) {
  if (value == null) return '';
  const text = String(value).trim();
  return text === '-' || text === 'null' || text === 'undefined' ? '' : text;
}

function uniqueValues(values) {
  return values.map(cleanText).filter((value, index, all) => value && all.indexOf(value) === index);
}

function formatThaiDateParts(value) {
  const date = parseToADDate(value);
  if (!date) return { day: '', month: '', year: '' };
  return {
    day: String(date.getDate()),
    month: THAI_MONTHS[date.getMonth()],
    year: String(date.getFullYear() + 543)
  };
}

function formatDateSentence(value) {
  const parts = formatThaiDateParts(value);
  return {
    day: parts.day,
    month: parts.month,
    year: parts.year
  };
}

function getLicenseKind(driver = {}) {
  const value = cleanText(driver.DRIVER_LC_TYPE);
  const match = value.match(/^(?:ท\.?\s*|type\s*)([1-4])$/i);
  return match ? Number(match[1]) : null;
}

function hasAllDriverTypes(driver = {}) {
  return /^ท\./.test(cleanText(driver.DRIVER_LC_TYPE));
}

function checkbox(label, checked) {
  return `<span class="checkbox-option"><span class="checkbox-mark${checked ? ' filled' : ''}">(${checked ? '✓' : '&nbsp;'})</span> ${escapeHtml(label)}</span>`;
}

function filled(value) {
  return `<strong class="filled">${escapeHtml(value)}</strong>`;
}

function formField(label, value) {
  return `<p class="field"><span class="field-label">${escapeHtml(label)}</span> `
    + `<span class="field-value">${filled(value)}</span></p>`;
}

function safeImageSource(value) {
  const source = cleanText(value);
  return /^(?:blob:|data:image\/(?:png|jpeg|jpg|webp|gif);base64,)/i.test(source)
    ? source
    : '';
}

export function buildDriverHistoryDocumentHtml(driver, options = {}) {
  if (!driver) return '';

  const {
    photoUrl = '',
    signatureDataUrl = '',
    signatureName = '',
    preview = false,
    previewScale = 1
  } = options;
  const screenScale = Math.max(0.1, Math.min(1, Number(previewScale) || 1));
  const scaledPageWidth = cssPixels(A4_PREVIEW_WIDTH_PX * screenScale);
  const scaledPageHeight = cssPixels(A4_PREVIEW_HEIGHT_PX * screenScale);
  const customerName = cleanText(driver.CUSTOMER_FULL_NAME)
    || cleanText(driver.CUSTOMER_SHORT_NAME);
  const vehicles = Array.isArray(driver.vehicles)
    ? driver.vehicles.filter((vehicle) => vehicle && typeof vehicle === 'object')
    : [];
  const vehiclePlates = uniqueValues(vehicles.map((vehicle) => (
    [vehicle.VH_REGIS_PLATE, vehicle.VH_REGIS_PROVINCE]
      .map(cleanText)
      .filter(Boolean)
      .join(' ')
  ))).join(', ');
  const vehicleNumbers = uniqueValues(vehicles.map((vehicle) => vehicle.VH_CODE)).join(', ');
  const startDate = formatDateSentence(driver.REGISTOR);
  const resignDate = formatDateSentence(driver.RESIGN);
  const resignationDate = resignDate.day
    ? `${resignDate.day} ${resignDate.month} พ.ศ. ${resignDate.year}`
    : '';
  const licenseKind = getLicenseKind(driver);
  const allDriverTypes = hasAllDriverTypes(driver);
  const imageSource = safeImageSource(photoUrl);
  const signatureSource = safeImageSource(signatureDataUrl);
  const photoMarkup = imageSource
    ? `<img class="photo" src="${escapeHtml(imageSource)}" alt="รูปพนักงาน" />`
    : '<div class="photo photo-placeholder">รูปพนักงาน</div>';
  const signatureMarkup = signatureSource
    ? `<img class="signature" src="${escapeHtml(signatureSource)}" alt="ลายเซ็นผู้รายงาน" />`
    : '';
  const signatureNameMarkup = signatureSource ? escapeHtml(cleanText(signatureName)) : '';
  const screenStyles = preview
    ? `@media screen {
        html { width:100%; min-height:100%; }
        body { margin:0; padding:12px 0; background:#e1e8ed; overflow:auto; }
        .preview-page-wrap { position:relative; width:${scaledPageWidth}; min-height:${scaledPageHeight}; margin:0 auto; }
        .document-page { position:absolute; top:0; left:0; transform:scale(${screenScale}); transform-origin:top left;
          outline:1px solid #cfd5dc; box-shadow:0 2px 12px rgba(16,24,40,.16); }
      }`
    : `@media screen { body { background:#e1e8ed; padding:16px 0; }
        .document-page { margin:0 auto; box-shadow:0 2px 12px rgba(16,24,40,.16); } }`;

  return `<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>แบบประวัติผู้ประจำรถ</title>
    <style>
      @page { size:A4 portrait; margin:0; }
      * { box-sizing:border-box; }
      html,body { margin:0; color:#111; font-family:"TH Sarabun New", "Sarabun", Tahoma, "Noto Looped Thai", sans-serif;
        font-size:10pt; font-weight:400; line-height:1.62; }
      .document-page { width:210mm; min-height:297mm; padding:12mm 15mm 8mm; background:#fff;
        display:flex; flex-direction:column; overflow-wrap:anywhere; }
      .document-body { flex:0 0 auto; min-width:0; }
      strong,.filled { font-weight:700; }
      h1 { font-size:17pt; font-weight:700; text-align:center; margin:0 0 4mm; line-height:1.2; }
      .photo-wrap { display:flex; justify-content:center; height:39mm; margin:0 auto 6mm; }
      .photo { display:block; width:34mm; height:39mm; object-fit:contain; object-position:center; }
      .photo-placeholder { display:flex; align-items:center; justify-content:center; font-size:9pt; color:#667085; border:1px solid #d0d5dd; }
      p { margin:0 0 2.8mm; }
      .intro { margin-bottom:2.8mm; }
      .company-line {
        display: block;
        width: 100%;
        min-width: 0;
        white-space: nowrap;
      }

      .company-line-text {
        display: inline-block;
        white-space: nowrap;
        font-size: 10pt;
        letter-spacing: normal;
        transform-origin: left center;
      }

      .company-line .filled {
        font-weight: 700;
      }
      .indent { margin-left:12mm; }
      .date-line { display:flex; align-items:baseline; flex-wrap:wrap; gap:1.4mm; margin:0 0 2.8mm 12mm; }
      .date-value { display:inline-block; text-align:center; border-bottom:0.75px dotted #555; min-width:15mm; padding:0 1mm; }
      .date-value.month { min-width:34mm; }
      .date-value.year { min-width:28mm; }
      .resignation-line { display:flex; align-items:baseline; gap:1.5mm; margin-left:12mm; }
      .resignation-value { width:79mm; max-width:75%; text-align:center; border-bottom:0.75px dotted #555; }
      .field { display:flex; align-items:baseline; gap:1.5mm; min-width:0; }
      .field-label { flex:0 0 auto; max-width:100%; }
      .field-value { flex:1 1 0; min-width:0; border-bottom:0.75px dotted #555; min-height:1.2em; overflow-wrap:anywhere; }
      .license-intro { margin-bottom:1mm; }
      .license-options { display:grid; grid-template-columns: max-content minmax(0,1fr) max-content 35mm;
        grid-template-rows:repeat(4, minmax(7.6mm,auto)); column-gap:4mm; align-items:center;
        margin:0 10mm 2mm 13mm; }
      .driver-type-label { grid-column:1; grid-row:2; white-space:nowrap; }
      .type-all { grid-column:2; grid-row:2; }
      .type-personal { grid-column:2; grid-row:3; }
      .kind-label { grid-column:3; grid-row:2; white-space:nowrap; }
      .kind-option { grid-column:4; }
      .checkbox-option { white-space:nowrap; font-weight:400; }
      .checkbox-mark { display:inline-block; min-width:1.2em; text-align:center; }
      .checkbox-mark.filled { font-weight:700; }
      .license-number-line { display:flex; align-items:baseline; gap:1.4mm; flex-wrap:wrap; }
      .license-number-line .field-value { flex:1 1 24mm; }
      .signature-area { display:flex; justify-content:flex-end; margin:1mm 7mm 2.5mm 0; break-inside:avoid; }
      .signature-box { width:108mm; max-width:100%; text-align:center; }
      .signature-label { display:flex; align-items:flex-end; gap:1.5mm; white-space:nowrap; }
      .signature-slot { flex:1 1 auto; min-width:0; height:15mm; border-bottom:0.75px dotted #555;
        display:flex; align-items:flex-end; justify-content:center; }
      .signature { display:block; max-width:100%; width:100%; height:14mm; object-fit:contain; }
      .signature-name { display:flex; align-items:baseline; justify-content:center; gap:0.6mm; margin-top:3mm; }
      .signature-name-line { width:69mm; max-width:80%; border-bottom:0.75px dotted #555; min-height:1em; overflow-wrap:anywhere; }
      .warning { margin:6mm 0 0; font-size:9.5pt; line-height:1.45; font-weight:400; break-inside:avoid; }
      .report-brand { text-align:center; color:#235976; font-size:8pt; }
      .document-body { position:relative; isolation:isolate; }
      .report-mark { position:absolute; left:25%; top:45%; width:50%; z-index:-1; }
      .document-footer { display:flex; justify-content:space-between; align-items:flex-end; gap:5mm;
        margin-top:auto; padding-top:3mm; font-size:8pt; line-height:1.3; }
      .document-footer span:last-child { text-align:right; }
      ${screenStyles}
      @media print {
        html,body { width:auto; margin:0; padding:0; background:#fff; }
        .preview-page-wrap { position:static; width:auto; min-height:0; margin:0; }
        /* iPad Safari adds its own print margins, so a full 297mm sheet spills onto page 2. */
        .document-page { position:static; width:210mm; min-height:270mm; margin:0; transform:none;
          outline:0; box-shadow:none; break-after:avoid; page-break-after:avoid; }
        .document-footer, .report-brand { break-inside:avoid; page-break-inside:avoid; }
        img, .date-value, .resignation-value, .field-value, .signature-slot, .signature-name-line { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
      }
    </style></head><body>${preview ? '<div class="preview-page-wrap">' : ''}
    <main class="document-page"><div class="document-body">
      <div class="report-brand">${reportHeading()}</div><img class="report-mark" src="${reportWatermark}" alt="" /><h1>แบบประวัติผู้ประจำรถ</h1>
      <div class="photo-wrap">${photoMarkup}</div>
      <p class="intro company-line">
        <span class="company-line-text">
          ชื่อผู้ได้รับใบอนุญาตประกอบการขนส่ง ${filled(TRANSPORT_LICENSE_HOLDERS)}
        </span>
      </p>
      <p class="intro company-line">ประเภทใบอนุญาตประกอบการขนส่ง ${filled(TRANSPORT_LICENSE_TYPE)}</p>
      <p>ใบอนุญาตประกอบการขนส่ง เลขที่ใบอนุญาต ${filled(TRANSPORT_LICENSE_NUMBERS)} ขอรายงานประวัติผู้ประจำรถ ดังนี้</p>
      <div class="date-line"><span>เมื่อวันที่เริ่มงาน</span>
        <span class="date-value">${filled(startDate.day)}</span><span>เดือน</span>
        <span class="date-value month">${filled(startDate.month)}</span><span>พ.ศ.</span>
        <span class="date-value year">${filled(startDate.year)}</span></div>
      <p class="indent">ข้าพเจ้าได้ เข้าทำงาน โดยปฏิบัติหน้าที่ ${filled('พนักงานขับรถรับ-ส่งพนักงาน')}</p>
      <p class="resignation-line"><span>วันที่ เลิกจ้าง</span><span class="resignation-value">${resignationDate ? filled(resignationDate) : '(ยังไม่ระบุ)'}</span></p>
      <p class="license-intro">บุคคลตามข้อมูลข้างต้น เป็นผู้ได้รับใบอนุญาต เป็น</p>
      <div class="license-options">
        <span class="driver-type-label"><strong>ผู้ขับรถ</strong> ประเภท</span>
        <span class="type-all">${checkbox('ทุกประเภท', allDriverTypes)}</span>
        <span class="type-personal">${checkbox('ส่วนบุคคล', false)}</span>
        <span class="kind-label">ชนิดที่</span>
        ${[1, 2, 3, 4].map((kind) => `<span class="kind-option" style="grid-row:${kind}">${checkbox(String(kind), licenseKind === kind)}</span>`).join('')}
      </div>
      <p class="license-number-line"><span class="field-label">ใบอนุญาตเลขที่ใบขับขี่</span>
        <span class="field-value">${filled(driver.DRIVER_LC_NO)}</span>
        <span class="field-label">ออกโดยนายทะเบียนประจำจังหวัด</span>
        <span class="field-value">${filled(driver.DRIVER_LC_ISSUE_LOCA)}</span></p>
      ${formField('เลขบัตรประจำตัวประชาชน', driver.IDENNO)}
      ${formField('ที่อยู่ผู้ประจำรถ', cleanText(buildDriverAddress(driver)))}
      ${formField('ทะเบียนรถ', vehiclePlates)}
      <div class="signature-area"><div class="signature-box">
        <div class="signature-label"><span>(ลงชื่อ)</span><span class="signature-slot">${signatureMarkup}</span><strong>ผู้รายงาน</strong></div>
        <div class="signature-name"><span>(</span><span class="signature-name-line">${signatureNameMarkup}</span><span>)</span></div>
      </div></div>
      <p class="warning"><strong>คำเตือน</strong> ผู้ประกอบการขนส่งต้องจัดทำประวัติผู้ประจำรถ ตามแบบรายงานนี้ส่งไปยังนายทะเบียนที่ออกใบอนุญาตประกอบการขนส่งภายใน ๑๕ วัน นับแต่วันที่รับ หรือเลิกจ้างผู้ประจำรถ หรือนับแต่วันเปลี่ยนแปลงหน้าที่</p>
    </div><footer class="document-footer"><span>${filled(customerName)}</span><span>เบอร์รถ ${filled(vehicleNumbers)}</span></footer><div class="report-brand">${reportNotice}</div>
    </main>${preview ? '</div>' : ''}</body></html>`;
}

export default buildDriverHistoryDocumentHtml;
