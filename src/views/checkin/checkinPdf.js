import {
  BOTTOM, FONT, HEAD, PAGE, createDocument, signerLine
} from 'src/views/vehicleInspection/inspectionPdf';
import { formatThaiInspectionDate } from 'src/views/vehicleInspection/vehicleInspectionDateUtils';
import {
  MANUAL_METHOD_NOTE, affiliationOf, describeAudience, methodLabel, stampOf
} from './checkinLabels';

const TITLE = 'ใบตอบรับการเข้าร่วมกิจกรรม';
const INFO_WIDTHS = [120, PAGE.width - 2 * PAGE.margin - 120];
const TABLE_WIDTHS = [34, 56, 140, 74, 74, 140, 118, 82];
const TABLE_HEADER = ['ลำดับ', 'รหัส', 'ชื่อ - นามสกุล', 'แผนก', 'ตำแหน่ง', 'สังกัด', 'เวลาที่เช็ค', 'วิธีเช็ค']
  .map((label) => ({ ...HEAD, text: label, size: 10 }));
const SIGNATURE_BLOCK = 150;

/** "23/12/2026 10:26:05", Bangkok time, taken once when the export window opens. */
export const exportStamp = (date = new Date()) => date
  .toLocaleString('en-GB', { timeZone: 'Asia/Bangkok' }).replace(',', '');

/** "ใบตอบรับเข้าร่วมกิจกรรม_<title>_<date>.pdf", without characters Windows rejects. */
export function checkinPdfFileName(session) {
  const title = String(session.title || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()
    .slice(0, 80);
  return `ใบตอบรับเข้าร่วมกิจกรรม_${title}_${session.sessionDate}.pdf`;
}

// faded logo in the middle; the note, the source line and the page number at the foot of each page
function brandPages(pages, logo, exportedAt, note) {
  pages.forEach((canvas, index) => {
    const ctx = canvas.getContext('2d');
    if (logo) {
      const width = 460;
      const height = (width * logo.height) / logo.width;
      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.drawImage(logo, (PAGE.width - width) / 2, (PAGE.height - height) / 2, width, height);
      ctx.restore();
    }
    const y = PAGE.height - 14;
    ctx.font = `9px ${FONT}`;
    ctx.fillStyle = '#555';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    if (note) ctx.fillText(`หมายเหตุ: ${note}`, PAGE.margin, y - 14);
    ctx.fillText(`ข้อมูลนี้มาจากระบบ ERP บริษัท  ·  ส่งออกเมื่อ ${exportedAt} (เวลาไทย)`, PAGE.margin, y);
    ctx.textAlign = 'right';
    ctx.fillText(`หน้า ${index + 1}/${pages.length}`, PAGE.width - PAGE.margin, y);
  });
}

/**
 * The attendance document of one round as A4 portrait pages.
 * data: { session, rows (the participants the screen filter shows), filterText, showCheckedCount,
 *   exportedAt }.
 * signatures.preparer: the round creator's signature, placed once under the table;
 * signers.preparer: { name, position } typed in the signing window.
 */
export function drawCheckin(data, createCanvas, logo, signatures = {}, signers = {}) {
  const {
    session, rows, filterText, showCheckedCount, exportedAt
  } = data;
  const doc = createDocument(createCanvas);
  const { margin } = PAGE;

  const startPage = () => {
    doc.addPage();
    doc.logo(logo);
    doc.text(TITLE, PAGE.width / 2, 66, { size: 18, bold: true, align: 'center' });
    return 96;
  };
  const tableHeader = (top) => {
    const height = doc.rowHeight(TABLE_HEADER, TABLE_WIDTHS, 24);
    doc.row(TABLE_HEADER, TABLE_WIDTHS, top, height);
    return top + height;
  };

  let y = startPage();
  const checked = rows.filter((row) => row.checkedInAt).length;
  [
    ['หัวข้อกิจกรรม', session.title],
    ['วันที่', formatThaiInspectionDate(session.sessionDate)],
    session.location && ['สถานที่', session.location],
    ['กลุ่มผู้เข้าร่วม', describeAudience(session)],
    ['รายชื่อในเอกสาร', `${filterText} · ${rows.length} คน${showCheckedCount ? ` (เช็คแล้ว ${checked} คน)` : ''}`]
  ].filter(Boolean).forEach(([label, value]) => {
    const cells = [{ ...HEAD, text: label, align: 'left' }, { text: value, align: 'left' }];
    const height = doc.rowHeight(cells, INFO_WIDTHS, 22);
    doc.row(cells, INFO_WIDTHS, y, height);
    y += height;
  });
  y = tableHeader(y + 14);

  rows.forEach((row, index) => {
    const cells = [
      { text: String(index + 1) },
      { text: row.employeeCode || '-' },
      { text: row.fullName, align: 'left' },
      { text: row.department || '-', align: 'left' },
      { text: row.position || '-', align: 'left' },
      { text: affiliationOf(row), align: 'left' },
      { text: row.checkedInAt ? stampOf(row.checkedInAt) : 'ยังไม่เช็ค' },
      { text: methodLabel(row) || '-' }
    ].map((cell) => ({ ...cell, size: 10 }));
    const height = doc.rowHeight(cells, TABLE_WIDTHS, 22);
    if (y + height > BOTTOM) y = tableHeader(startPage());
    doc.row(cells, TABLE_WIDTHS, y, height);
    y += height;
  });

  // the confirmation signature follows the table; a new page only when it does not fit
  if (y + SIGNATURE_BLOCK > BOTTOM) y = startPage();
  const x = PAGE.width - margin - 260;
  doc.text('ขอรับรองว่ารายชื่อข้างต้นถูกต้อง', x + 130, y + 26, { align: 'center' });
  doc.signature(signatures.preparer, x + 50, y + 40, 180, 44);
  doc.text('(ลงชื่อ)', x, y + 82);
  doc.rule(x + 44, x + 260, y + 86, true);
  const signer = signers.preparer || {};
  doc.text(`( ${signerLine(signer.name || session.createdByName || '', signer.position)} )`, x + 152, y + 104, { align: 'center' });
  doc.text('ผู้จัดทำเอกสาร', x + 152, y + 124, { bold: true, align: 'center' });

  const manual = rows.some((row) => row.checkMethod === 'manual');
  brandPages(doc.pages, logo, exportedAt, manual ? MANUAL_METHOD_NOTE : '');
  return doc.pages;
}

/** For SignDocumentDialog; only the round creator may sign, under their own name by default. */
export const checkinDocument = (session) => ({
  title: TITLE,
  draw: drawCheckin,
  signsLastPage: true,
  slots: [{
    key: 'preparer', label: 'ผู้จัดทำเอกสาร', allowed: Boolean(session.createdByMe), defaultName: session.createdByName || ''
  }]
});
